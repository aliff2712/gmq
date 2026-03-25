'use client'

import { useState, useTransition } from 'react'
import { getRekapBulanan, type StudentRekap } from '@/app/actions/getRekapBulanan'
import { formatDate, formatDateId, BULAN_ID } from '@/lib/utils'
import { Download, ChevronDown } from 'lucide-react'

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
    const titleKelas = kelasFilter === 'SEMUA' ? 'X & XI' : kelasFilter
    
    // Page 1: Header + Stat Cards + Main Table
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text(`Rekap Tilawah Kelas ${titleKelas}`, 14, 18)
    
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100)
    doc.text(`${BULAN_ID[month - 1]} ${year} | Dicetak: ${formatDateId(formatDate(now))}`, 14, 24)

    // Stat Cards
    doc.setFontSize(10)
    doc.setTextColor(0)
    let totalMengisi = 0
    let totalTidakMengisi = 0
    const filtered = kelasFilter === 'SEMUA' ? students : students.filter((s) => s.kelas === kelasFilter)
    filtered.forEach((s) => {
      dates.forEach((d) => {
        if (s.reports[d] === 1) totalMengisi++
        if (s.reports[d] === 0) totalTidakMengisi++
      })
    })
    
    const statsText = `Total Siswa: ${filtered.length}   |   Hari dalam Bulan: ${dates.length}   |   Total Mengisi: ${totalMengisi}   |   Total Sanksi: ${totalTidakMengisi * 3} ayat`
    doc.text(statsText, 14, 32)

    // Main Table
    const head = [['No', 'Nama', 'K', 'Jurusan', ...dates.map((d) => d.split('-')[2]), '✗', 'Sanksi']]
    const body = filtered.map((s, i) => {
      let tidakMengisi = 0
      const days = dates.map((d) => {
        const pass = s.reports[d]
        if (pass === 1) return '✓'
        if (pass === 0) {
          tidakMengisi++
          return '✗'
        }
        return '-'
      })
      
      return [
        i + 1,
        s.nama,
        s.kelas,
        s.jurusan,
        ...days,
        tidakMengisi,
        tidakMengisi > 0 ? `${tidakMengisi * 3} ayat` : '-'
      ]
    })

    autoTable(doc, {
      head,
      body,
      startY: 38,
      styles: { fontSize: 7, cellPadding: 1, halign: 'center' },
      columnStyles: {
        0: { halign: 'center', cellWidth: 7 },
        1: { halign: 'left', cellWidth: 'auto' },
        2: { halign: 'center', cellWidth: 8 },
        3: { halign: 'left', cellWidth: 15 },
      },
      headStyles: { fillColor: [16, 185, 129], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 250, 248] },
      margin: { left: 10, right: 10 }
    })

    // Sanksi Table Data
    const sanksiList = filtered
      .map((s) => {
        let tm = 0
        dates.forEach((d) => { if (s.reports[d] === 0) tm++ })
        return { ...s, tidakMengisi: tm }
      })
      .filter((s) => s.tidakMengisi > 0)
      .sort((a, b) => b.tidakMengisi - a.tidakMengisi)

    if (sanksiList.length > 0) {
      doc.addPage()
      doc.setFontSize(16)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(0)
      doc.text(`Daftar Sanksi`, 14, 18)
      
      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(100)
      doc.text(`${BULAN_ID[month - 1]} ${year}`, 14, 24)

      const headSanksi = [['No', 'Nama Siswa', 'Kelas/Jurusan', 'Tidak Mengisi', 'Sanksi']]
      const bodySanksi = sanksiList.map((s, i) => [
        i + 1,
        s.nama,
        `${s.kelas} ${s.jurusan}`,
        `${s.tidakMengisi}x`,
        `${s.tidakMengisi * 3} ayat`
      ])

      autoTable(doc, {
        head: headSanksi,
        body: bodySanksi,
        startY: 30,
        styles: { fontSize: 9, cellPadding: 2, halign: 'center' },
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'left', cellWidth: 60 },
          2: { halign: 'left', cellWidth: 40 },
          3: { halign: 'center', cellWidth: 30 },
          4: { halign: 'center', cellWidth: 30 },
        },
        headStyles: { fillColor: [239, 68, 68], textColor: 255 },
        alternateRowStyles: { fillColor: [254, 242, 242] },
      })
    }

    // PDF Footer
    // @ts-ignore
    const pageCount = doc.internal.getNumberOfPages()
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i)
        doc.setFontSize(8)
        doc.setTextColor(150)
        doc.text(
          '✓ = Mengisi  |  ✗ = Tidak Mengisi  |  - = Belum Ada Data   •   Sanksi = Jumlah tidak mengisi × 3 ayat',
          14, doc.internal.pageSize.getHeight() - 10
        )
    }

    doc.save(`rekap-tilawah-${BULAN_ID[month - 1].toLowerCase()}-${year}.pdf`)
  }

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i)

  const filteredStudents =
    kelasFilter === 'SEMUA' ? students : students.filter((s) => s.kelas === kelasFilter)

  let totalMengisi = 0
  let totalTidakMengisi = 0
  filteredStudents.forEach((s) => {
    dates.forEach((d) => {
      if (s.reports[d] === 1) totalMengisi++
      if (s.reports[d] === 0) totalTidakMengisi++
    })
  })

  const printDateStr = formatDateId(formatDate(now))

  const sanksiList = filteredStudents
    .map((s) => {
      let tm = 0
      dates.forEach((d) => { if (s.reports[d] === 0) tm++ })
      return { ...s, tidakMengisi: tm }
    })
    .filter((s) => s.tidakMengisi > 0)
    .sort((a, b) => b.tidakMengisi - a.tidakMengisi)

  return (
    <div className="space-y-4">
      {/* Header & Stats */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">
          Rekap Tilawah Kelas {kelasFilter === 'SEMUA' ? 'X & XI' : kelasFilter}
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          {BULAN_ID[month - 1]} {year} | Dicetak: {printDateStr}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="glass rounded-xl p-4 flex flex-col gap-1">
          <span className="text-slate-400 text-sm">Total Siswa</span>
          <span className="text-2xl font-bold text-white">{filteredStudents.length}</span>
        </div>
        <div className="glass rounded-xl p-4 flex flex-col gap-1">
          <span className="text-slate-400 text-sm">Hari dalam Bulan</span>
          <span className="text-2xl font-bold text-blue-400">{dates.length}</span>
        </div>
        <div className="glass rounded-xl p-4 flex flex-col gap-1">
          <span className="text-slate-400 text-sm">Total Mengisi</span>
          <span className="text-2xl font-bold text-emerald-400">{totalMengisi}</span>
        </div>
        <div className="glass rounded-xl p-4 flex flex-col gap-1">
          <span className="text-slate-400 text-sm">Total Sanksi</span>
          <span className="text-2xl font-bold text-red-500">{totalTidakMengisi * 3} <span className="text-sm font-medium">ayat</span></span>
        </div>
      </div>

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
                <th className="px-4 py-3 text-slate-400 font-medium text-center whitespace-nowrap">Total hari<br/>tidak mengisi</th>
                <th className="px-4 py-3 text-slate-400 font-medium text-center">Sanksi</th>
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
                  let tm = 0
                  dates.forEach((d) => {
                    if (student.reports[d] === 0) tm++
                  })
                  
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
                            ) : status === 0 ? (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-500/20 text-red-400 text-xs font-bold">✗</span>
                            ) : (
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/5 text-slate-600 text-xs">—</span>
                            )}
                          </td>
                        )
                      })}
                      <td className="px-4 py-3 text-center">
                        <span className="font-semibold text-slate-300">
                          {tm > 0 ? `${tm}x` : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-bold text-red-400 whitespace-nowrap">
                          {tm > 0 ? `${tm * 3} ayat` : '—'}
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
            {filteredStudents.length} siswa · {dates.length} hari
          </div>
        )}
      </div>

      {/* Sanksi Table */}
      {sanksiList.length > 0 && (
        <div className="mt-8 space-y-4">
          <h2 className="text-xl font-bold text-white">Daftar Sanksi</h2>
          <div className="glass rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/8">
                    <th className="w-12 bg-slate-900/80 px-3 py-3 text-left text-slate-400 font-medium">No</th>
                    <th className="bg-slate-900/80 px-4 py-3 text-left text-slate-400 font-medium">Nama Siswa</th>
                    <th className="px-4 py-3 text-left text-slate-400 font-medium">Jurusan</th>
                    <th className="px-4 py-3 text-center text-slate-400 font-medium whitespace-nowrap">Tidak Mengisi</th>
                    <th className="px-4 py-3 text-center text-slate-400 font-medium">Sanksi</th>
                  </tr>
                </thead>
                <tbody>
                  {sanksiList.map((s, i) => (
                    <tr key={s.id} className="border-b border-white/5 hover:bg-white/3 transition-colors">
                      <td className="px-3 py-3 text-slate-500">{i + 1}</td>
                      <td className="px-4 py-3 text-white font-medium">{s.nama}</td>
                      <td className="px-4 py-3 text-slate-300">{s.kelas} {s.jurusan}</td>
                      <td className="px-4 py-3 text-center text-amber-400 font-medium">{s.tidakMengisi}x</td>
                      <td className="px-4 py-3 text-center text-red-500 font-bold">{s.tidakMengisi * 3} ayat</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-white/8 text-xs text-slate-500">
              {sanksiList.length} siswa dengan sanksi bulan ini
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
