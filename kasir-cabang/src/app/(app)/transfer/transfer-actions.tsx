'use client'

import { useState, useTransition } from 'react'
import { closeTransfer } from './actions'

export function TransferActions({ id, no, canReceive, canCancel }: { id: string; no: string; canReceive: boolean; canCancel: boolean }) {
  const [pending, start] = useTransition()
  const [err, setErr] = useState('')
  const [confirm, setConfirm] = useState<'terima' | 'batal' | null>(null)
  const run = (a: 'terima' | 'batal') =>
    start(async () => {
      const r = await closeTransfer(id, a)
      setConfirm(null)
      if (!r.ok) setErr(r.error)
    })
  if (!canReceive && !canCancel) return null
  return (
    <div className="grid justify-items-end gap-1">
      {confirm ? (
        <div className="flex flex-wrap items-center justify-end gap-1">
          <span className="text-sm">{confirm === 'terima' ? `Terima semua barang ${no}?` : `Batalkan ${no}? Stok kembali ke pengirim.`}</span>
          <button className={`btn btn-sm ${confirm === 'terima' ? 'btn-primary' : 'btn-dark'}`} disabled={pending} onClick={() => run(confirm)}>
            {pending ? '…' : 'Ya'}
          </button>
          <button className="btn btn-sm" onClick={() => setConfirm(null)} disabled={pending}>Tidak</button>
        </div>
      ) : (
        <div className="flex gap-1">
          {canReceive && <button className="btn btn-sm btn-primary" onClick={() => setConfirm('terima')}>Terima</button>}
          {canCancel && <button className="btn btn-sm btn-ghost btn-danger" onClick={() => setConfirm('batal')}>Batalkan</button>}
        </div>
      )}
      {err && <p className="text-sm text-brand">{err}</p>}
    </div>
  )
}
