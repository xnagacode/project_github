'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { ScannerButton } from '@/components/scanner'
import { rupiah } from '@/lib/format'
import type { Branch, Product } from '@/lib/types'
import { saveProduct, type ProductFormState } from './actions'

export function ProductForm({
  product, cost, branches, categories,
}: { product?: Product; cost?: number; branches: Branch[]; categories: string[] }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProduct, {})
  const [barcode, setBarcode] = useState(product?.barcode ?? '')
  const [c, setC] = useState(String(cost ?? ''))
  const [r, setR] = useState(String(product?.retail_price ?? ''))
  const [w, setW] = useState(String(product?.wholesale_price ?? ''))
  const n = (s: string) => Number(s.replace(/\D/g, '')) || 0
  const margin = (price: string) => (n(price) > 0 ? Math.round(((n(price) - n(c)) / n(price)) * 100) : 0)
  const warn =
    n(w) > n(r) && n(r) > 0
      ? 'Harga grosir lebih mahal dari eceran.'
      : n(c) > 0 && (n(w) < n(c) || n(r) < n(c))
        ? 'Ada harga jual di bawah harga modal.'
        : ''

  return (
    <form action={action} className="grid max-w-3xl gap-5">
      {product && <input type="hidden" name="id" value={product.id} />}
      <section className="card grid gap-4 sm:grid-cols-2">
        <h2 className="text-2xl font-extrabold sm:col-span-2">Identitas</h2>
        <label className="label sm:col-span-2">
          Nama produk
          <input className="input" id="p-name" name="name" required defaultValue={product?.name} placeholder="mis. Pomade Oil Classic 100 g" />
        </label>
        <label className="label">
          Barcode
          <div className="flex gap-2">
            <input className="input" id="p-barcode" name="barcode" value={barcode} onChange={(e) => setBarcode(e.target.value)} inputMode="numeric" placeholder="Scan atau ketik" />
            <ScannerButton onCode={setBarcode} label="Scan" />
          </div>
        </label>
        <label className="label">
          SKU / kode internal
          <input className="input" id="p-sku" name="sku" defaultValue={product?.sku ?? ''} placeholder="mis. POM-OIL-100" />
        </label>
        <label className="label">
          Kategori
          <input className="input" id="p-category" name="category" list="categories" defaultValue={product?.category ?? ''} placeholder="Oil-based, Water-based, Clay…" />
          <datalist id="categories">{categories.map((x) => <option key={x} value={x} />)}</datalist>
        </label>
        <label className="label">
          Satuan
          <input className="input" id="p-unit" name="unit" defaultValue={product?.unit ?? 'pcs'} />
        </label>
      </section>

      <section className="card grid gap-4 sm:grid-cols-3">
        <h2 className="text-2xl font-extrabold sm:col-span-3">Harga</h2>
        <label className="label">
          Harga modal (Rp)
          <input className="input" id="p-cost" name="cost_price" inputMode="numeric" required value={c} onChange={(e) => setC(e.target.value)} />
          <small>Hanya terlihat oleh owner.</small>
        </label>
        <label className="label">
          Harga eceran (Rp)
          <input className="input" id="p-retail" name="retail_price" inputMode="numeric" required value={r} onChange={(e) => setR(e.target.value)} />
          <small>Margin {margin(r)}% · laba {rupiah(n(r) - n(c))}</small>
        </label>
        <label className="label">
          Harga grosir (Rp)
          <input className="input" id="p-wholesale" name="wholesale_price" inputMode="numeric" required value={w} onChange={(e) => setW(e.target.value)} />
          <small>Margin {margin(w)}% · laba {rupiah(n(w) - n(c))}</small>
        </label>
        <label className="label">
          Grosir mulai qty
          <input className="input" id="p-minqty" name="wholesale_min_qty" inputMode="numeric" required defaultValue={product?.wholesale_min_qty ?? 12} />
          <small>Kasir otomatis memakai harga grosir mulai jumlah ini.</small>
        </label>
        <label className="label">
          Batas stok menipis
          <input className="input" id="p-minstock" name="min_stock" inputMode="numeric" defaultValue={product?.min_stock ?? 5} />
        </label>
        <label className="flex items-center gap-2 self-center font-semibold">
          <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="h-5 w-5" />
          Aktif dijual
        </label>
        {warn && <p className="alert text-sm sm:col-span-3">{warn}</p>}
      </section>

      {!product && (
        <section className="card grid gap-4 sm:grid-cols-2">
          <h2 className="text-2xl font-extrabold sm:col-span-2">Stok awal</h2>
          {branches.map((b) => (
            <label key={b.id} className="label">
              {b.name}
              <input className="input" id={`p-stock-${b.code}`} name={`stock_${b.id}`} inputMode="numeric" placeholder="0" />
            </label>
          ))}
          <p className="text-sm text-mute sm:col-span-2">Stok berikutnya ditambah dari menu Stok → Stok masuk, atau dipindah lewat Transfer.</p>
        </section>
      )}

      {state.error && <p role="alert" className="alert">{state.error}</p>}
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={pending}>{pending ? 'Menyimpan…' : product ? 'Simpan perubahan' : 'Simpan produk'}</button>
        <Link href="/produk" className="btn">Batal</Link>
      </div>
    </form>
  )
}
