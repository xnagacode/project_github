'use client'

import Link from 'next/link'
import { useMemo, useRef, useState, useTransition } from 'react'
import { BranchPicker } from '@/components/branch-picker'
import { ScannerButton } from '@/components/scanner'
import { Receipt } from '@/components/receipt'
import { PrintButton } from '@/components/print-button'
import { useOnline } from '@/components/online-banner'
import { rupiah } from '@/lib/format'
import type { Branch } from '@/lib/types'
import type { SaleDetail } from '@/lib/sales'
import { createSale } from './actions'

export type PosProduct = {
  id: string
  sku: string | null
  barcode: string | null
  name: string
  category: string | null
  unit: string
  retail_price: number
  wholesale_price: number
  wholesale_min_qty: number
  stock: number
}

type Tier = 'auto' | 'eceran' | 'grosir'
type Line = { id: string; qty: number; tier: Tier }
type Method = 'tunai' | 'qris' | 'transfer'

const METHODS: { v: Method; l: string }[] = [
  { v: 'tunai', l: 'Tunai' },
  { v: 'qris', l: 'QRIS' },
  { v: 'transfer', l: 'Transfer' },
]

const newRef = () => crypto.randomUUID()

export function Pos({
  branch, branches, isOwner, products,
}: { branch: Branch; branches: Branch[]; isOwner: boolean; products: PosProduct[] }) {
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])
  const byCode = useMemo(() => {
    const m = new Map<string, PosProduct>()
    for (const p of products) {
      if (p.barcode) m.set(p.barcode.trim().toLowerCase(), p)
      if (p.sku) m.set(p.sku.trim().toLowerCase(), p)
    }
    return m
  }, [products])

  const [cart, setCart] = useState<Line[]>([])
  const [query, setQuery] = useState('')
  const [discount, setDiscount] = useState('')
  const [method, setMethod] = useState<Method>('tunai')
  const [paid, setPaid] = useState('')
  const [clientRef, setClientRef] = useState(newRef)
  const [msg, setMsg] = useState<{ kind: 'err' | 'ok'; text: string } | null>(null)
  const [receipt, setReceipt] = useState<SaleDetail | null>(null)
  const [pending, start] = useTransition()
  const online = useOnline()
  const search = useRef<HTMLInputElement>(null)
  const cartRef = useRef<HTMLElement>(null)

  const flash = (text: string, kind: 'err' | 'ok' = 'err') => setMsg({ kind, text })

  const tierOf = (l: Line, p: PosProduct): 'eceran' | 'grosir' => {
    if (l.tier === 'auto') return l.qty >= p.wholesale_min_qty ? 'grosir' : 'eceran'
    if (l.tier === 'grosir' && l.qty < p.wholesale_min_qty && !isOwner) return 'eceran'
    return l.tier
  }

  const lines = cart
    .map((l) => {
      const p = byId.get(l.id)
      if (!p) return null
      const tier = tierOf(l, p)
      const price = tier === 'grosir' ? p.wholesale_price : p.retail_price
      return { ...l, mode: l.tier, p, tier, price, total: price * l.qty }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
  const subtotal = lines.reduce((a, l) => a + l.total, 0)
  const disc = Math.min(Math.max(0, Number(discount) || 0), subtotal)
  const total = subtotal - disc
  const paidNum = paid === '' ? null : Number(paid)
  const change = paidNum === null ? null : paidNum - total
  const units = lines.reduce((a, l) => a + l.qty, 0)

  function setQty(id: string, qty: number) {
    const p = byId.get(id)
    if (!p) return
    if (qty > p.stock) {
      flash(`Stok ${p.name} di ${branch.name} tinggal ${p.stock} ${p.unit}`)
      qty = p.stock
    }
    setCart((c) => (qty <= 0 ? c.filter((l) => l.id !== id) : c.map((l) => (l.id === id ? { ...l, qty } : l))))
  }

  function add(p: PosProduct, n = 1) {
    const cur = cart.find((l) => l.id === p.id)?.qty ?? 0
    if (cur + n > p.stock) {
      flash(p.stock <= 0 ? `${p.name} habis di ${branch.name}` : `Stok ${p.name} tinggal ${p.stock} ${p.unit}`)
      return
    }
    setMsg(null)
    setCart((c) => (c.some((l) => l.id === p.id) ? c.map((l) => (l.id === p.id ? { ...l, qty: l.qty + n } : l)) : [...c, { id: p.id, qty: n, tier: 'auto' }]))
  }

  function addByCode(code: string) {
    const p = byCode.get(code.trim().toLowerCase())
    if (p) {
      add(p)
      return true
    }
    flash(`Barcode ${code} belum terdaftar`)
    return false
  }

  const q = query.trim().toLowerCase()
  const shown = useMemo(() => {
    const list = q
      ? products.filter((p) => `${p.name} ${p.sku ?? ''} ${p.barcode ?? ''} ${p.category ?? ''}`.toLowerCase().includes(q))
      : products
    return list.slice(0, 60)
  }, [products, q])

  function onSearchEnter() {
    if (!q) return
    if (byCode.has(q)) addByCode(q)
    else if (shown.length === 1) add(shown[0])
    else {
      flash(shown.length ? 'Pilih produk dari daftar' : `Tidak ada produk “${query}”`)
      return
    }
    setQuery('')
  }

  function reset() {
    setCart([])
    setDiscount('')
    setPaid('')
    setMethod('tunai')
    setClientRef(newRef())
    setMsg(null)
    search.current?.focus()
  }

  function checkout() {
    if (!lines.length || pending) return
    if (method === 'tunai' && paidNum !== null && paidNum < total) {
      flash('Uang diterima kurang dari total')
      return
    }
    start(async () => {
      const res = await createSale({
        branchId: branch.id,
        items: lines.map((l) => ({ productId: l.id, qty: l.qty, tier: l.mode === 'auto' ? null : l.mode })),
        discount: disc,
        method,
        paid: method === 'tunai' ? paidNum ?? total : null,
        clientRef,
      })
      if (!res.ok) {
        flash(res.error)
        return
      }
      setReceipt(res.data!)
      reset()
    })
  }

  const quickCash = [...new Set([total, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000])].filter((v) => v > 0)

  return (
    <div className="pb-20 lg:pb-0">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-extrabold md:text-5xl">Kasir</h1>
          <p className="text-mute">{branch.name} · {products.length} produk aktif</p>
        </div>
        {isOwner && <BranchPicker branches={branches} current={branch.code} />}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section className="min-w-0">
          <div className="mb-3 flex gap-2">
            <input
              ref={search}
              id="pos-search"
              className="input"
              type="search"
              inputMode="search"
              placeholder="Scan barcode / ketik nama atau SKU, lalu Enter"
              value={query}
              autoFocus
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  onSearchEnter()
                }
              }}
              aria-label="Cari produk atau scan barcode"
            />
            <ScannerButton continuous onCode={addByCode} label="Scan" className="btn btn-dark" />
          </div>
          {msg && (
            <p role="alert" className={`alert mb-3 text-sm ${msg.kind === 'ok' ? 'alert-ok' : ''}`}>
              {msg.text}
            </p>
          )}
          {products.length === 0 ? (
            <div className="card py-10 text-center text-mute">
              Belum ada produk. {isOwner ? <Link className="font-semibold text-brand underline" href="/produk/baru">Tambah produk</Link> : 'Minta owner menambahkan produk.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {shown.map((p) => {
                const inCart = cart.find((l) => l.id === p.id)?.qty ?? 0
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={p.stock <= 0}
                    onClick={() => add(p)}
                    className="relative grid gap-1 rounded-2xl border border-line bg-panel p-3 text-left transition hover:border-ink active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {inCart > 0 && (
                      <span className="absolute right-2 top-2 grid h-7 min-w-7 place-items-center rounded-full bg-brand px-2 text-sm font-bold text-white">
                        {inCart}
                      </span>
                    )}
                    <b className="pr-8 leading-snug">{p.name}</b>
                    <span className="text-xs text-mute">{p.sku ?? p.category ?? ' '}</span>
                    <span className="whitespace-nowrap text-lg font-bold">{rupiah(p.retail_price)}</span>
                    <span className="text-xs text-mute">
                      Grosir {rupiah(p.wholesale_price)} ≥{p.wholesale_min_qty}
                    </span>
                    <span className={`text-xs ${p.stock <= 0 ? 'font-bold text-brand' : 'text-mute'}`}>
                      {p.stock <= 0 ? 'Stok habis' : `Stok ${p.stock} ${p.unit}`}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
          {shown.length === 60 && <p className="mt-3 text-sm text-mute">Menampilkan 60 produk pertama. Ketik untuk mempersempit.</p>}
        </section>

        <aside ref={cartRef} className="receipt rounded-md border border-line p-4 shadow-[0_10px_24px_-18px_rgba(0,0,0,.45)] lg:sticky lg:top-36">
          <div className="text-center">
            <div className="text-base font-bold">Kios Pomade</div>
            <div className="text-mute">{branch.name}</div>
          </div>
          <hr className="my-3 border-dashed border-ink/40" />
          {lines.length === 0 ? (
            <p className="py-8 text-center text-mute">Keranjang kosong.<br />Scan atau ketuk produk.</p>
          ) : (
            <ul className="grid gap-3">
              {lines.map((l) => {
                const canGrosir = isOwner || l.qty >= l.p.wholesale_min_qty
                return (
                  <li key={l.id}>
                    <div className="flex justify-between gap-2 font-semibold">
                      <span className="min-w-0">{l.p.name}</span>
                      <span className="whitespace-nowrap">{rupiah(l.total)}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 font-sans">
                      <div className="flex items-center gap-1">
                        <button type="button" className="btn btn-sm w-9 px-0" onClick={() => setQty(l.id, l.qty - 1)} aria-label="Kurangi">−</button>
                        <input
                          className="input h-9 min-h-9 w-16 px-1 text-center"
                          inputMode="numeric"
                          value={l.qty}
                          aria-label={`Jumlah ${l.p.name}`}
                          onChange={(e) => setQty(l.id, Math.max(0, parseInt(e.target.value.replace(/\D/g, '') || '0', 10)))}
                        />
                        <button type="button" className="btn btn-sm w-9 px-0" onClick={() => setQty(l.id, l.qty + 1)} aria-label="Tambah">+</button>
                        <button type="button" className="btn btn-ghost btn-sm w-9 px-0" onClick={() => setQty(l.id, 0)} aria-label={`Hapus ${l.p.name}`}>×</button>
                      </div>
                      <button
                        type="button"
                        className={`pill ${l.tier === 'grosir' ? 'pill-warn' : ''}`}
                        title={canGrosir ? 'Ganti jenis harga' : `Harga grosir mulai ${l.p.wholesale_min_qty} ${l.p.unit}`}
                        onClick={() => {
                          const next: Tier = l.tier === 'grosir' ? 'eceran' : 'grosir'
                          if (next === 'grosir' && !canGrosir) {
                            flash(`Harga grosir ${l.p.name} mulai ${l.p.wholesale_min_qty} ${l.p.unit}`)
                            return
                          }
                          setCart((c) => c.map((x) => (x.id === l.id ? { ...x, tier: next } : x)))
                        }}
                      >
                        {l.tier === 'grosir' ? 'Grosir' : 'Eceran'} · {rupiah(l.price)}
                        {l.mode === 'auto' ? ' (otomatis)' : ''}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <hr className="my-3 border-dashed border-ink/40" />
          <Row a="Subtotal" b={rupiah(subtotal)} />
          {disc > 0 && <Row a="Diskon" b={'-' + rupiah(disc)} />}
          <div className="flex justify-between py-1 text-xl font-bold">
            <span>Total</span>
            <span>{rupiah(total)}</span>
          </div>
          <div className="mt-3 grid gap-3 font-sans">
            <label className="label">
              Diskon (Rp)
              <input className="input" id="pos-discount" inputMode="numeric" placeholder="0" value={discount}
                onChange={(e) => setDiscount(e.target.value.replace(/\D/g, ''))} />
            </label>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Metode bayar">
              {METHODS.map((m) => (
                <button key={m.v} type="button" className="chip h-11 justify-center" aria-pressed={method === m.v} onClick={() => setMethod(m.v)}>
                  {m.l}
                </button>
              ))}
            </div>
            {method === 'tunai' && (
              <>
                <label className="label">
                  Uang diterima (Rp)
                  <input className="input" id="pos-paid" inputMode="numeric" placeholder={String(total)} value={paid}
                    onChange={(e) => setPaid(e.target.value.replace(/\D/g, ''))}
                    onKeyDown={(e) => e.key === 'Enter' && checkout()} />
                </label>
                <div className="flex flex-wrap gap-2">
                  {quickCash.map((v) => (
                    <button key={v} type="button" className="btn btn-sm flex-1 border-dashed" onClick={() => setPaid(String(v))}>
                      {v === total ? 'Uang pas' : rupiah(v)}
                    </button>
                  ))}
                </div>
                <div className="receipt flex justify-between">
                  <span>Kembalian</span>
                  <span className={change !== null && change < 0 ? 'font-bold text-brand' : 'font-bold'}>
                    {change === null ? '—' : rupiah(change)}
                  </span>
                </div>
              </>
            )}
            <button type="button" className="btn btn-primary h-14 text-lg" disabled={!lines.length || pending || !online} onClick={checkout}>
              {pending ? 'Menyimpan…' : !online ? 'Offline' : `Bayar ${rupiah(total)}`}
            </button>
            {lines.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={reset} disabled={pending}>
                Kosongkan keranjang
              </button>
            )}
          </div>
        </aside>
      </div>

      {lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 bg-ink px-4 py-3 text-white lg:hidden">
          <div>
            <div className="text-xs opacity-80">{units} item</div>
            <div className="text-xl font-bold">{rupiah(total)}</div>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => cartRef.current?.scrollIntoView({ behavior: 'smooth' })}>
            Lihat &amp; bayar
          </button>
        </div>
      )}

      {receipt && <ReceiptDialog sale={receipt} onClose={() => { setReceipt(null); search.current?.focus() }} />}
    </div>
  )
}

function Row({ a, b }: { a: string; b: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span>{a}</span>
      <span>{b}</span>
    </div>
  )
}

function ReceiptDialog({ sale, onClose }: { sale: SaleDetail; onClose: () => void }) {
  return (
    <dialog
      className="sheet"
      ref={(el) => {
        if (el && !el.open) el.showModal()
      }}
      onClose={onClose}
    >
      <div className="grid gap-3 p-4">
        <h2 className="text-center text-3xl font-extrabold">Transaksi berhasil</h2>
        {sale.payment_method === 'tunai' && Number(sale.change) > 0 && (
          <p className="text-center text-lg">
            Kembalian <b className="text-2xl">{rupiah(sale.change)}</b>
          </p>
        )}
        <div className="max-h-[50dvh] overflow-y-auto">
          <Receipt sale={sale} />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <PrintButton />
          <form method="dialog">
            <button className="btn btn-primary" autoFocus>Transaksi baru</button>
          </form>
        </div>
      </div>
    </dialog>
  )
}
