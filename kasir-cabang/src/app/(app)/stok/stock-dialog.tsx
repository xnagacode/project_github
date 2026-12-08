'use client'

import { useActionState, useRef, useState } from 'react'
import type { Branch } from '@/lib/types'
import { stockAction, type StockFormState } from './actions'

type P = { id: string; name: string; unit: string; qty: Record<string, number> }

export function StockButtons({ product, branches, defaultBranch }: { product: P; branches: Branch[]; defaultBranch?: string }) {
  const [mode, setMode] = useState<'masuk' | 'opname' | null>(null)
  return (
    <div className="flex justify-end gap-1">
      <button type="button" className="btn btn-sm" onClick={() => setMode('masuk')}>Stok masuk</button>
      <button type="button" className="btn btn-sm" onClick={() => setMode('opname')}>Opname</button>
      {mode && <StockDialog key={mode} mode={mode} product={product} branches={branches} defaultBranch={defaultBranch} onClose={() => setMode(null)} />}
    </div>
  )
}

function StockDialog({
  mode, product, branches, defaultBranch, onClose,
}: { mode: 'masuk' | 'opname'; product: P; branches: Branch[]; defaultBranch?: string; onClose: () => void }) {
  const [state, action, pending] = useActionState<StockFormState, FormData>(stockAction, {})
  const [branch, setBranch] = useState(defaultBranch ?? branches[0]?.id)
  const ref = useRef<HTMLDialogElement>(null)
  const current = product.qty[branch ?? ''] ?? 0
  return (
    <dialog
      ref={(el) => {
        ref.current = el
        if (el && !el.open) el.showModal()
      }}
      className="sheet text-left"
      onClose={onClose}
    >
      <form action={action} className="grid gap-4 p-5">
        <div>
          <h2 className="text-3xl font-extrabold">{mode === 'masuk' ? 'Stok masuk' : 'Stok opname'}</h2>
          <p className="text-mute">{product.name}</p>
        </div>
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="product" value={product.id} />
        <label className="label">
          Cabang
          <select className="select" name="branch" value={branch} onChange={(e) => setBranch(e.target.value)}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name} (stok {product.qty[b.id] ?? 0})</option>)}
          </select>
        </label>
        {mode === 'masuk' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">
              Jumlah masuk ({product.unit})
              <input className="input" name="qty" inputMode="numeric" required autoFocus />
            </label>
            <label className="label">
              Harga beli per {product.unit} (opsional)
              <input className="input" name="cost" inputMode="numeric" placeholder="Kosongkan bila sama" />
              <small>Jika diisi, harga modal dihitung ulang rata-rata.</small>
            </label>
          </div>
        ) : (
          <label className="label">
            Stok hasil hitung fisik ({product.unit})
            <input className="input" name="qty" inputMode="numeric" required autoFocus defaultValue={current} key={branch} />
            <small>Stok di sistem saat ini: {current}. Selisih dicatat di riwayat mutasi.</small>
          </label>
        )}
        <label className="label">
          Catatan
          <input className="input" name="note" placeholder={mode === 'masuk' ? 'mis. Supplier / no. nota' : 'mis. Opname akhir bulan'} />
        </label>
        {state.error && <p role="alert" className="alert text-sm">{state.error}</p>}
        {state.ok && <p role="status" className="alert alert-ok text-sm">{state.ok}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={() => ref.current?.close()}>{state.ok ? 'Tutup' : 'Batal'}</button>
          <button className="btn btn-primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan'}</button>
        </div>
      </form>
    </dialog>
  )
}
