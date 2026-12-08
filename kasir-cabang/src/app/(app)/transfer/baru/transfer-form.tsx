'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ScannerButton } from '@/components/scanner'
import type { Branch } from '@/lib/types'
import { createTransfer } from '../actions'

export type TProduct = { id: string; name: string; sku: string | null; barcode: string | null; unit: string; stock: number }

export function TransferForm({ from, targets, products }: { from: Branch; targets: Branch[]; products: TProduct[] }) {
  const router = useRouter()
  const [to, setTo] = useState(targets[0]?.id ?? '')
  const [lines, setLines] = useState<Record<string, number>>({})
  const [query, setQuery] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [pending, start] = useTransition()
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const byCode = useMemo(() => {
    const m = new Map<string, TProduct>()
    for (const p of products) {
      if (p.barcode) m.set(p.barcode.toLowerCase(), p)
      if (p.sku) m.set(p.sku.toLowerCase(), p)
    }
    return m
  }, [products])

  const q = query.trim().toLowerCase()
  const matches = q ? products.filter((p) => `${p.name} ${p.sku ?? ''} ${p.barcode ?? ''}`.toLowerCase().includes(q)).slice(0, 8) : []

  function add(p: TProduct, n = 1) {
    setErr('')
    setLines((l) => ({ ...l, [p.id]: Math.min(p.stock, (l[p.id] ?? 0) + n) }))
    setQuery('')
  }
  function addCode(code: string) {
    const p = byCode.get(code.trim().toLowerCase())
    if (p) add(p)
    else setErr(`Barcode ${code} tidak ada di stok ${from.name}`)
  }

  const entries = Object.entries(lines).filter(([, v]) => v > 0)
  const units = entries.reduce((a, [, v]) => a + v, 0)

  function submit() {
    if (!to) return setErr('Pilih cabang tujuan')
    if (!entries.length) return setErr('Tambahkan barang yang dikirim')
    start(async () => {
      const r = await createTransfer({ from: from.id, to, items: entries.map(([productId, qty]) => ({ productId, qty })), note })
      if (!r.ok) return setErr(r.error)
      router.push('/transfer?status=dikirim')
    })
  }

  return (
    <div className="grid max-w-3xl gap-5">
      <section className="card grid gap-4 sm:grid-cols-2">
        <label className="label">
          Dari
          <input className="input bg-panel" value={from.name} readOnly />
        </label>
        <label className="label">
          Ke cabang
          <select className="select" id="t-to" value={to} onChange={(e) => setTo(e.target.value)}>
            {targets.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      </section>

      <section className="card grid gap-3">
        <h2 className="text-2xl font-extrabold">Barang</h2>
        <div className="relative flex gap-2">
          <input
            className="input"
            id="t-search"
            type="search"
            placeholder="Scan barcode atau ketik nama produk"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              if (byCode.has(q)) addCode(q)
              else if (matches.length === 1) add(matches[0])
            }}
          />
          <ScannerButton continuous onCode={addCode} label="Scan" className="btn btn-dark" />
          {matches.length > 0 && (
            <ul className="absolute inset-x-0 top-12 z-10 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
              {matches.map((p) => (
                <li key={p.id}>
                  <button type="button" className="flex w-full justify-between gap-3 px-3 py-3 text-left hover:bg-panel" onClick={() => add(p)}>
                    <span>{p.name}</span>
                    <span className="whitespace-nowrap text-sm text-mute">stok {p.stock}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {entries.length === 0 ? (
          <p className="py-6 text-center text-mute">Belum ada barang. Hanya produk yang punya stok di {from.name} yang bisa dikirim.</p>
        ) : (
          <table className="tbl">
            <thead><tr><th>Produk</th><th className="n">Stok {from.code}</th><th className="n">Kirim</th><th /></tr></thead>
            <tbody>
              {entries.map(([id, v]) => {
                const p = byId.get(id)!
                return (
                  <tr key={id}>
                    <td>{p.name}</td>
                    <td className="n">{p.stock}</td>
                    <td className="n">
                      <input
                        className="input ml-auto h-10 min-h-10 w-24 text-right"
                        inputMode="numeric"
                        aria-label={`Jumlah kirim ${p.name}`}
                        value={v}
                        onChange={(e) => {
                          const n = parseInt(e.target.value.replace(/\D/g, '') || '0', 10)
                          setLines((l) => ({ ...l, [id]: Math.min(p.stock, n) }))
                        }}
                      />
                    </td>
                    <td className="n">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLines((l) => ({ ...l, [id]: 0 }))} aria-label={`Hapus ${p.name}`}>×</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot><tr><td colSpan={2}>Total</td><td className="n">{units} unit</td><td /></tr></tfoot>
          </table>
        )}
      </section>

      <label className="label">
        Catatan
        <input className="input" id="t-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. dikirim via ekspedisi, no. resi" />
      </label>
      {err && <p role="alert" className="alert">{err}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary" disabled={pending || !entries.length} onClick={submit}>
          {pending ? 'Mengirim…' : `Kirim ${units} unit`}
        </button>
        <Link href="/transfer" className="btn">Batal</Link>
      </div>
    </div>
  )
}
