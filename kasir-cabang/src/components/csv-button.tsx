'use client'

/** Unduh tabel sebagai CSV (dibuka benar oleh Excel / Google Sheets). */
export function CsvButton({ filename, rows, label = 'Unduh CSV' }: { filename: string; rows: (string | number)[][]; label?: string }) {
  return (
    <button
      type="button"
      className="btn"
      onClick={() => {
        const esc = (v: string | number) => {
          const s = String(v ?? '')
          return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
        }
        const csv = '﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
        a.download = filename
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      }}
    >
      {label}
    </button>
  )
}
