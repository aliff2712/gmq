'use server'

import { createClient } from '@/lib/supabase/server'
import { parseNamesFromText, isNameMatch } from '@/lib/parser/tilawahParser'
import { revalidatePath } from 'next/cache'

export type ProsesLaporanResult = {
  success: boolean
  matched: string[]
  unmatched: string[]
  totalParsed: number
  error?: string
}

export async function prosesLaporan(
  _prevState: ProsesLaporanResult | undefined,
  formData: FormData
): Promise<ProsesLaporanResult> {
  const supabase = await createClient()

  // Auth check
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, matched: [], unmatched: [], totalParsed: 0, error: 'Tidak terautentikasi.' }
  }

  const waText = (formData.get('waText') as string)?.trim()
  const tanggal = formData.get('tanggal') as string
  const kelas = formData.get('kelas') as 'X' | 'XI' | 'SEMUA'

  if (!waText || !tanggal) {
    return { success: false, matched: [], unmatched: [], totalParsed: 0, error: 'Teks dan tanggal wajib diisi.' }
  }

  // Fetch all students
  const { data: students, error: studentsError } = await supabase
    .from('students')
    .select('id, nama, kelas')

  if (studentsError || !students) {
    return { success: false, matched: [], unmatched: [], totalParsed: 0, error: 'Gagal mengambil data siswa.' }
  }

  // Parse WA text for each relevant kelas
  const kelasTargets: Array<'X' | 'XI'> = kelas === 'SEMUA' ? ['X', 'XI'] : [kelas]
  const allParsedNames: Array<{ name: string; kelas: 'X' | 'XI' }> = []

  for (const k of kelasTargets) {
    const names = parseNamesFromText(waText, k)
    names.forEach(name => allParsedNames.push({ name, kelas: k }))
  }

  const matched: string[] = []
  const unmatched: string[] = []
  const matchedStudentIds: Set<number> = new Set()

  // Match parsed names to students in DB
  for (const { name, kelas: parsedKelas } of allParsedNames) {
    const student = students.find(
      (s) => s.kelas === parsedKelas && isNameMatch(s.nama, name)
    )
    if (student) {
      matchedStudentIds.add(student.id)
      matched.push(`${student.nama} (${student.kelas})`)
    } else {
      unmatched.push(`${name} (${parsedKelas})`)
    }
  }

  // Upsert matched reports (status = 1)
  if (matchedStudentIds.size > 0) {
    const upsertRows = Array.from(matchedStudentIds).map((id) => ({
      student_id: id,
      tanggal,
      status: 1,
    }))

    const { error: upsertError } = await supabase
      .from('tilawah_reports')
      .upsert(upsertRows, { onConflict: 'student_id,tanggal' })

    if (upsertError) {
      return { success: false, matched, unmatched, totalParsed: allParsedNames.length, error: 'Gagal menyimpan laporan.' }
    }
  }

  revalidatePath('/dashboard/rekap')

  return {
    success: true,
    matched,
    unmatched,
    totalParsed: allParsedNames.length,
  }
}
