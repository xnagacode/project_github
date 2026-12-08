'use client'

import { useActionState, useState } from 'react'
import { voidSale, type VoidState } from './actions'

export function VoidForm({ id }: { id: string }) {
  const [open, setOpen] = useState(false)
  const [state, action, pending] = useActionState<VoidState, FormData>(voidSale, {})
  if (!open) return <button className="btn btn-ghost btn-danger" onClick={() => setOpen(true)}>Batalkan transaksi</button>
  return (
    <form action={action} className="card grid gap-3">
      <input type="hidden" name="id" value={id} />
      <p className="text-sm">Stok akan dikembalikan ke cabang dan transaksi tidak dihitung di laporan.</p>
      <label className="label">
        Alasan
        <input className="input" name="reason" required autoFocus placeholder="mis. salah input jumlah" />
      </label>
      {state.error && <p role="alert" className="alert text-sm">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn btn-dark" disabled={pending}>{pending ? 'Membatalkan…' : 'Ya, batalkan'}</button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>Tidak</button>
      </div>
    </form>
  )
}
