import RekapTable from '@/app/components/RekapTable'
import { getRekapBulanan } from '@/app/actions/getRekapBulanan'

export const metadata = { title: 'Rekap Bulanan — Tilawah Tracker' }

export default async function RekapPage() {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1

  const { students, dates, error } = await getRekapBulanan(year, month, 'SEMUA')

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Rekap Bulanan</h1>
        <p className="text-slate-400 text-sm mt-1">
          Ringkasan kehadiran tilawah harian per siswa.
        </p>
        {error && (
          <p className="mt-2 text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2 inline-block">
            {error}
          </p>
        )}
      </div>
      <RekapTable
        initialStudents={students}
        initialDates={dates}
        initialYear={year}
        initialMonth={month}
      />
    </div>
  )
}
