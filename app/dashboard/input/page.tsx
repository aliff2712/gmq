import InputForm from '@/app/components/InputForm'

export const metadata = { title: 'Input Laporan — Tilawah Tracker' }

export default function InputPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Input Laporan Tilawah</h1>
        <p className="text-slate-400 text-sm mt-1">
          Tempel teks WhatsApp group, pilih tanggal & kelas, lalu proses.
        </p>
      </div>
      <InputForm />
    </div>
  )
}
