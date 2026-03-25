'use client'

import { useActionState } from 'react'
import { prosesLaporan, type ProsesLaporanResult } from '@/app/actions/prosesLaporan'
import { formatDate } from '@/lib/utils'
import { CheckCircle, XCircle, AlertCircle } from 'lucide-react'

const initialState: ProsesLaporanResult = {
  success: false,
  matched: [],
  unmatched: [],
  totalParsed: 0,
}

export default function InputForm() {
  const [state, action, pending] = useActionState(prosesLaporan, initialState)

  const today = formatDate(new Date())

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Form Panel */}
      <div className="lg:col-span-3">
        <div className="glass rounded-2xl p-6">
          <form action={action} className="space-y-5">
            {/* Row: date + kelas */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="tanggal" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Tanggal
                </label>
                <input
                  id="tanggal"
                  name="tanggal"
                  type="date"
                  defaultValue={today}
                  required
                  className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/12 text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all duration-200 [color-scheme:dark]"
                />
              </div>
              <div>
                <label htmlFor="kelas" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Kelas
                </label>
                <select
                  id="kelas"
                  name="kelas"
                  defaultValue=""
                  required
                  className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/12 text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all duration-200"
                >
                  <option value="" disabled className="bg-slate-800">Pilih Kelas</option>
                  <option value="X" className="bg-slate-800">Kelas X</option>
                  <option value="XI" className="bg-slate-800">Kelas XI</option>
                </select>
              </div>
            </div>

            {/* Textarea */}
            <div>
              <label htmlFor="waText" className="block text-sm font-medium text-slate-300 mb-1.5">
                Teks WhatsApp
                <span className="ml-2 text-slate-500 font-normal text-xs">— tempel isi pesan grup</span>
              </label>
              <textarea
                id="waText"
                name="waText"
                rows={14}
                required
                placeholder={`*Kelas X*\n1. Ahmad Fauzi x ipa q.s Al-Baqarah\n2. Siti Aisyah x dkv juz 30\n\n*Kelas XI*\n1. Budi Santoso xi rpl surah yasin\n2. Angghia xi mp tarjim`}
                className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/12 text-white placeholder-slate-600 font-mono text-sm leading-relaxed focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all duration-200 resize-none"
              />
            </div>

            {state?.error && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/12 border border-red-500/25 text-red-300 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {state.error}
              </div>
            )}

            <button
              type="submit"
              disabled={pending}
              className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-white font-semibold transition-all duration-200 shadow-lg shadow-emerald-500/20 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {pending ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Memproses...
                </span>
              ) : (
                '🔍 Proses Laporan'
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Result Panel */}
      <div className="lg:col-span-2 space-y-4">
        {state?.success ? (
          <>
            {/* Stats */}
            <div className="glass rounded-2xl p-5">
              <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-400" />
                Hasil Proses
              </h2>
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[
                  { label: 'Diparsing', value: state.totalParsed, color: 'text-slate-300' },
                  { label: 'Cocok', value: state.matched.length, color: 'text-emerald-400' },
                  { label: 'Tidak Cocok', value: state.unmatched.length, color: 'text-amber-400' },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-white/5 rounded-xl p-3 text-center">
                    <div className={`text-2xl font-bold ${color}`}>{value}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Matched */}
            {state.matched.length > 0 && (
              <div className="glass rounded-2xl p-5">
                <h3 className="text-emerald-400 text-sm font-semibold mb-3 flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4" /> Berhasil Dicocokkan ({state.matched.length})
                </h3>
                <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                  {state.matched.map((name, i) => (
                    <li key={i} className="text-sm text-slate-300 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                      {name}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Unmatched */}
            {state.unmatched.length > 0 && (
              <div className="glass rounded-2xl p-5">
                <h3 className="text-amber-400 text-sm font-semibold mb-3 flex items-center gap-1.5">
                  <XCircle className="w-4 h-4" /> Tidak Ditemukan ({state.unmatched.length})
                </h3>
                <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                  {state.unmatched.map((name, i) => (
                    <li key={i} className="text-sm text-slate-400 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                      {name}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <div className="glass rounded-2xl p-6 flex flex-col items-center justify-center text-center min-h-48 text-slate-500">
            <span className="text-4xl mb-3">📋</span>
            <p className="text-sm">Hasil proses akan muncul di sini</p>
          </div>
        )}
      </div>
    </div>
  )
}
