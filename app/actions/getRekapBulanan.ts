'use server'

import { createClient } from '@/lib/supabase/server'
import { getMonthRange } from '@/lib/utils'

export type StudentRekap = {
  id: number
  nama: string
  kelas: 'X' | 'XI'
  jurusan: string
  reports: Record<string, number> // date -> status (0 or 1)
}

export type RekapBulananResult = {
  students: StudentRekap[]
  dates: string[]
  error?: string
}

export async function getRekapBulanan(
  year: number,
  month: number,
  kelasFilter: 'SEMUA' | 'X' | 'XI' = 'SEMUA'
): Promise<RekapBulananResult> {
  const supabase = await createClient()

  const { from, to } = getMonthRange(year, month)

  // Fetch students (filtered by kelas if needed)
  let studentQuery = supabase.from('students').select('id, nama, kelas, jurusan').order('kelas').order('nama')
  if (kelasFilter !== 'SEMUA') {
    studentQuery = studentQuery.eq('kelas', kelasFilter)
  }
  const { data: students, error: sErr } = await studentQuery
  if (sErr || !students) {
    return { students: [], dates: [], error: 'Gagal mengambil data siswa.' }
  }

  // Fetch reports for the month
  const studentIds = students.map((s) => s.id)
  const { data: reports, error: rErr } = await supabase
    .from('tilawah_reports')
    .select('student_id, tanggal, status')
    .in('student_id', studentIds.length > 0 ? studentIds : [-1])
    .gte('tanggal', from)
    .lte('tanggal', to)

  if (rErr) {
    return { students: [], dates: [], error: 'Gagal mengambil laporan.' }
  }

  // Collect unique dates that have at least one report
  const dateSet = new Set<string>()
  for (const r of reports ?? []) {
    dateSet.add(r.tanggal)
  }
  const dates = Array.from(dateSet).sort()

  // Build a report map per student
  const reportMap: Record<number, Record<string, number>> = {}
  for (const r of reports ?? []) {
    if (!reportMap[r.student_id]) reportMap[r.student_id] = {}
    reportMap[r.student_id][r.tanggal] = r.status
  }

  const result: StudentRekap[] = students.map((s) => ({
    id: s.id,
    nama: s.nama,
    kelas: s.kelas as 'X' | 'XI',
    jurusan: s.jurusan,
    reports: reportMap[s.id] ?? {},
  }))

  return { students: result, dates }
}
