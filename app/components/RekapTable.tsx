'use client'

import { useState, useTransition } from 'react'
import { getRekapBulanan, type StudentRekap } from '@/app/actions/getRekapBulanan'
import { formatDateId, BULAN_ID } from '@/lib/utils'
import { Download, ChevronDown } from 'lucide-react'

function getPercentage(reports: Record<string, number>, dates: string[]) {
  if (dates.length === 0) return 0
  const hadir = dates.filter((d) => reports[d] === 1).length
  return Math.round((hadir / dates.length) * 100)
}

interface Props {
  initialStudents: StudentRekap[]
  initialDates: string[]
  initialYear: number
  initialMonth: number
}

export default function RekapTable({ initialStudents, initialDates, initialYear, initialMonth }: Props) {
  const now = new Date()
  const [year, setYear] = useState(initialYear)
  const [month, setMonth] = useState(initialMonth)
  const [kelasFilter, setKelasFilter] = useState<'SEMUA' | 'X' | 'XI'>('SEMUA')
  const [students, setStudents] = useState<StudentRekap[]>(initialStudents)
  const [dates, setDates] = useState<string[]>(initialDates)
  const [isPending, startTransition] = useTransition()

  function load(y: number, m: number, k: 'SEMUA' | 'X' | 'XI') {
    startTransition(async () => {
      const result = await getRekapBulanan(y, m, k)
      setStudents(result.students)
      setDates(result.dates)
    })
  }

  function handleYearChange(newYear: number) {
    setYear(newYear)
    load(newYear, month, kelasFilter)
  }

  function handleMonthChange(newMonth: number) {
    setMonth(newMonth)
    load(year, newMonth, kelasFilter)
  }

  function handleKelasChange(k: 'SEMUA' | 'X' | 'XI') {
    setKelasFilter(k)
    load(year, month, k)
  }

  async function handleExportPDF() {
    const { default: jsPDF } = await import('jspdf')
    const { default: autoTable } = await import('jspdf-autotable')

    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
    doc.setFontSize(14)
    doc.text(`Rekap Tilawah — ${BULAN_ID[month - 1]} ${year}`, 14, 16)

    const head = [['No', 'Nama', 'Kelas', 'Jurusan', ...dates.map(formatDateId), '%']]
    const body = students.map((s, i) => [
      i + 1,
      s.nama,
      s.kelas,
      s.jurusan,
      ...dates.map((d) => (s.reports[d] === 1 ? '✓' : '—')),
      `${getPercentage(s.reports, dates)}%`,
    ])

    autoTable(doc, {
      head,
      body,
      startY: 22,
      styles: { fontSize: 7, cellPadding: 1.5 },
      headStyles: { fillColor: [16, 185, 129], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 250, 248] },
    })

    doc.save(`rekap-tilawah-${BULAN_ID[month - 1].toLowerCase()}-${year}.pdf`)
  }

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i)

  const filteredStudents =
    kelasFilter === 'SEMUA' ? students : students.filter((s) => s.kelas === kelasFilter)

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="glass rounded-2xl p-4 flex flex-wrap items-center gap-3">
        {/* Month */}
        <div className="relative">
          <select
            value={month}
            onChange={(e) => handleMonthChange(Number(e.target.value))}
            className="appearance-none pl-3 pr-8 py-2 rounded-xl bg-white/5 border border-white/12 text-white text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            {BULAN_ID.map((b, i) => (
              <option key={i} value={i + 1} className="bg-slate-800">{b}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
        </div>

        {/* Year */}
        <div className="relative">
          <select
            value={year}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            className="appearance-none pl-3 pr-8 py-2 rounded-xl bg-white/5 border border-white/12 text-white text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            {years.map((y) => (
              <option key={y} value={y} className="bg-slate-800">{y}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
        </div>

        {/* Kelas filter */}
        <div className="flex gap-1">
          {(['SEMUA', 'X', 'XI'] as const).map((k) => (
            <button
              key={k}
              onClick={() => handleKelasChange(k)}
              className={`px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 ${
                kelasFilter === k
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {k === 'SEMUA' ? 'Semua' : `Kelas ${k}`}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-3">
          {isPending && (
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className="w-3 h-3 border border-slate-400 border-t-transparent rounded-full animate-spin" />
              Memuat...
            </span>
          )}
          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-medium transition-all duration-150 shadow-lg shadow-emerald-500/20"
          >
            <Download className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="glass rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/8">
                <th className="sticky left-0 z-10 w-12 bg-slate-900/80 backdrop-blur px-3 py-3 text-left text-slate-400 font-medium whitespace-nowrap">No</th>
                <th className="sticky left-12 z-10 bg-slate-900/80 backdrop-blur px-4 py-3 text-left text-slate-400 font-medium whitespace-nowrap min-w-[150px]">Nama</th>
                <th className="px-4 py-3 text-left text-slate-400 font-medium">Kelas</th>
                <th className="px-4 py-3 text-left text-slate-400 font-medium">Jurusan</th>
                {dates.map((d) => (
                  <th key={d} className="px-3 py-3 text-slate-400 font-medium whitespace-nowrap text-center">
                    {formatDateId(d)}
                  </th>
                ))}
                <th className="px-4 py-3 text-slate-400 font-medium text-center">%</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={4 + dates.length + 1} className="text-center py-12 text-slate-500">
                    Tidak ada data untuk bulan ini.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student, i) => {
                  const pct = getPercentage(student.reports, dates)
                  return (
                    <tr key={student.id} className="border-b border-white/5 hover:bg-white/3 transition-colors">
                      <td className="sticky left-0 w-12 bg-slate-950/95 px-3 py-3 text-slate-500">{i + 1}</td>
                      <td className="sticky left-12 bg-slate-950/95 px-4 py-3 text-white font-medium whitespace-nowrap">{student.nama}</td>
                      <td className="px-4 py-3 text-slate-300">{student.kelas}</td>
                      <td className="px-4 py-3 text-slate-300 whitespace-nowrap">{student.jurusan}</td>
                      {dates.map((d) => {
                        const status = student.reports[d]
                        return (
                          <td key={d} className="px-3 py-3 text-center">
                            {status === 1 ? (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold">✓</span>
                            ) : (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/5 text-slate-600 text-xs">—</span>
                            )}
                          </td>
                        )
                      })}
                      <td className="px-4 py-3 text-center">
                        <span className={`font-semibold ${pct >= 80 ? 'text-emerald-400' : pct >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                          {dates.length > 0 ? `${pct}%` : '—'}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredStudents.length > 0 && (
          <div className="px-4 py-3 border-t border-white/8 text-xs text-slate-500">
            {filteredStudents.length} siswa · {dates.length} hari dicatat
          </div>
        )}
      </div>
    </div>
  )
}
