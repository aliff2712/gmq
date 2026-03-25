/**
 * tilawahParser.ts
 * Core WhatsApp group chat text parser for Tilawah Tracker.
 * Extracts student names and their class (kelas) from raw WA text.
 */

// Activity keywords that signal end of student name
const ACTIVITY_KEYWORDS = ['q.s', 'qs', 'surah', 'surat', 'juz', 'tasmi', 'tarjim', 'hafalan']

// Patterns that identify class section headers
const HEADER_X_RE = /^\*?kelas\s*x\b|\bx\s+(ipa|ips|dkv|tkj|tbsm|mia|iis)\b/i
const HEADER_XI_RE = /^\*?kelas\s*xi\b|\bxi\s+(rpl|mp|tbsm|dkv|mm|ipa|ips|mia|iis)\b/i

// Numbered list prefix: "1.", "2)", "3 .", etc.
const NUMBERED_LINE_RE = /^\s*\d+[\.\)]\s*/

// ─── String similarity helpers ────────────────────────────────────────────────

function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

function similarity(a: string, b: string): number {
  if (a === b) return 1
  const maxLen = Math.max(a.length, b.length)
  if (maxLen === 0) return 1
  return 1 - levenshtein(a, b) / maxLen
}

/**
 * Compare two words for a "match".
 * Rules:
 *  1. Exact → true
 *  2. Shorter is prefix of longer, but only if shorter ≤ 3 chars (abbreviation) → true
 *  3. Length ratio < 0.75 → false
 *  4. Levenshtein similarity ≥ 0.85 → true
 */
export function isWordMatch(a: string, b: string): boolean {
  if (a === b) return true
  const shorter = a.length <= b.length ? a : b
  const longer = a.length <= b.length ? b : a
  if (longer.startsWith(shorter) && shorter.length <= 3) return true
  if (shorter.length / longer.length < 0.75) return false
  return similarity(a, b) >= 0.85
}

/**
 * Check whether a candidate name matches a DB name.
 * Rules:
 *  - Normalize both (lowercase, strip non-latin, collapse spaces)
 *  - Equal after normalization → true
 *  - First word of candidate MUST match first word of DB name
 *  - All candidate words must find at least one matching word in DB name
 */
export function isNameMatch(dbName: string, candidate: string): boolean {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

  const db = normalize(dbName)
  const cand = normalize(candidate)
  if (!db || !cand) return false
  if (db === cand) return true

  const dbWords = db.split(' ')
  const candWords = cand.split(' ')

  // First word must match
  if (!isWordMatch(candWords[0], dbWords[0])) return false

  // Every candidate word must find a matching DB word
  for (const cw of candWords) {
    const found = dbWords.some((dw) => isWordMatch(cw, dw))
    if (!found) return false
  }
  return true
}

// ─── Name extraction helpers ──────────────────────────────────────────────────

/** Remove emojis, Arabic/non-latin chars, bullet symbols, extra whitespace */
function cleanName(raw: string): string {
  return raw
    .replace(/[\u{1F300}-\u{1FFFF}]/gu, '') // emojis
    .replace(/[\u0600-\u06FF\u0750-\u077F]/g, '') // Arabic
    .replace(/[^\x20-\x7E]/g, ' ') // non-ASCII
    .replace(/[•\-\*_]/g, ' ') // bullets/symbols
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .split(' ')
    .slice(0, 3)
    .join(' ')
}

/** Detect class from a line; returns 'X', 'XI', or null */
function detectClassFromLine(line: string): 'X' | 'XI' | null {
  const lower = line.toLowerCase()
  // Try XI first to avoid false match on X
  if (/\bxi\b/.test(lower)) return 'XI'
  if (/\bx\b/.test(lower)) return 'X'
  return null
}

/** Cut a line at the first occurrence of an activity keyword */
function cutAtActivity(s: string): string {
  const lower = s.toLowerCase()
  let cutIdx = s.length
  for (const kw of ACTIVITY_KEYWORDS) {
    const idx = lower.indexOf(kw)
    if (idx !== -1 && idx < cutIdx) cutIdx = idx
  }
  return s.slice(0, cutIdx).trim()
}

/** Extract name from text before the class indicator */
function extractNameBeforeClass(line: string, classKw: 'xi' | 'x'): string {
  const lower = line.toLowerCase()
  // find whole-word occurrence
  const re = new RegExp(`\\b${classKw}\\b`)
  const match = re.exec(lower)
  if (!match) return ''
  return cleanName(line.slice(0, match.index))
}

// ─── Main parser ──────────────────────────────────────────────────────────────

interface ParsedEntry {
  name: string
  kelas: 'X' | 'XI' | null
}

/**
 * Parse raw WhatsApp group chat text and extract student name candidates.
 * Returns names (raw cleaned) for a specific target class.
 */
export function parseNamesFromText(text: string, targetKelas: 'X' | 'XI'): string[] {
  const lines = text.split('\n')
  let sectionContext: 'X' | 'XI' | null = null
  const results: string[] = []

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue

    // ── Section header detection ──
    if (HEADER_XI_RE.test(line)) {
      sectionContext = 'XI'
      continue
    }
    if (HEADER_X_RE.test(line)) {
      sectionContext = 'X'
      continue
    }

    // ── Only process numbered lines ──
    if (!NUMBERED_LINE_RE.test(line)) continue

    // Strip the number prefix
    const content = line.replace(NUMBERED_LINE_RE, '').trim()
    if (!content) continue

    let detectedKelas: 'X' | 'XI' | null = null
    let name = ''

    // ── Inline class detection (XI before X) ──
    const lower = content.toLowerCase()
    if (/\bxi\b/.test(lower)) {
      detectedKelas = 'XI'
      name = extractNameBeforeClass(content, 'xi')
    } else if (/\bx\b/.test(lower)) {
      detectedKelas = 'X'
      name = extractNameBeforeClass(content, 'x')
    }

    // ── Fallback: cut at activity keyword, use section context ──
    if (!name) {
      const cut = cutAtActivity(content)
      name = cleanName(cut)
      detectedKelas = sectionContext
    }

    const effectiveKelas = detectedKelas ?? sectionContext

    // ── Filter by target class ──
    if (effectiveKelas === targetKelas && name.length > 0) {
      results.push(name)
    }
  }

  return results
}
