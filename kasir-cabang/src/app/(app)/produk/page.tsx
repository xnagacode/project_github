import { Suspense } from 'react'
import Link from 'next/link'
import { requireUser, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/fetch-all'
import { rupiah } from '@/lib/format'
import { Empty, Loading, PageHead } from '@/components/ui'
import type { Product } from '@/lib/types'

export const metadata = { title: 'Produk' }

export default function ProdukPage(props: PageProps<'/produk'>) {
  return (
    <Suspense fallback={<Loading />}>
      <Produk searchParams={props.searchParams} />
    </Suspense>
  )
}

async function Produk({ searchParams }: { searchParams: PageProps<'/produk'>['searchParams'] }) {
  const user = await requireUser()
  const sp = await searchParams
  const q = String(sp.q ?? '').replace(/[,()%*\\]/g, ' ').trim()
  const supabase = await createClient()
  const branches = await getBranches()

  const products = await fetchAll<Product>((a, b) => {
    let qb = supabase
      .from('products')
      .select('id, sku, barcode, name, category, unit, retail_price, wholesale_price, wholesale_min_qty, min_stock, active')
      .order('active', { ascending: false })
      .order('name')
    if (!user.isOwner) qb = qb.eq('active', true)
    if (q) qb = qb.or(`name.ilike.%${q}%,sku.ilike.%${q}%,barcode.ilike.%${q}%,category.ilike.%${q}%`)
    return qb.range(a, b)
  })
  const stock = await fetchAll<{ branch_id: string; product_id: string; qty: number }>((a, b) =>
    supabase.from('stock').select('branch_id, product_id, qty').range(a, b),
  )
  const costs = user.isOwner
    ? await fetchAll<{ product_id: string; cost_price: number }>((a, b) =>
        supabase.from('product_costs').select('product_id, cost_price').range(a, b),
      )
    : []
  const st = new Map(stock.map((s) => [`${s.branch_id}:${s.product_id}`, s.qty]))
  const cost = new Map(costs.map((c) => [c.product_id, Number(c.cost_price)]))

  return (
    <>
      <PageHead
        title="Produk"
        sub={`${products.length} produk${q ? ` cocok dengan “${q}”` : ''}`}
        actions={user.isOwner && <Link href="/produk/baru" className="btn btn-primary">+ Produk baru</Link>}
      />
      <form className="mb-4 flex gap-2" role="search">
        <input className="input max-w-md" type="search" name="q" defaultValue={q} placeholder="Cari nama, SKU, barcode, kategori" aria-label="Cari produk" />
        <button className="btn">Cari</button>
      </form>
      {products.length === 0 ? (
        <Empty title={q ? 'Tidak ditemukan' : 'Belum ada produk'}>
          {user.isOwner && !q && <Link className="font-semibold text-brand underline" href="/produk/baru">Tambah produk pertama</Link>}
        </Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Produk</th>
                {user.isOwner && <th className="n">Modal</th>}
                <th className="n">Eceran</th>
                <th className="n">Grosir</th>
                {user.isOwner && <th className="n">Margin</th>}
                {branches.map((b) => <th key={b.id} className="n">Stok {b.code}</th>)}
                {user.isOwner && <th />}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const cp = cost.get(p.id) ?? 0
                const margin = Number(p.retail_price) > 0 ? Math.round(((Number(p.retail_price) - cp) / Number(p.retail_price)) * 100) : 0
                return (
                  <tr key={p.id} className={p.active ? '' : 'opacity-50'}>
                    <td>
                      <b>{p.name}</b>
                      {!p.active && <span className="pill ml-2">nonaktif</span>}
                      <div className="text-sm text-mute">{[p.sku, p.barcode, p.category].filter(Boolean).join(' · ') || '—'}</div>
                    </td>
                    {user.isOwner && <td className="n">{rupiah(cp)}</td>}
                    <td className="n">{rupiah(p.retail_price)}</td>
                    <td className="n">
                      {rupiah(p.wholesale_price)}
                      <div className="text-xs text-mute">≥ {p.wholesale_min_qty} {p.unit}</div>
                    </td>
                    {user.isOwner && <td className="n">{margin}%</td>}
                    {branches.map((b) => {
                      const v = st.get(`${b.id}:${p.id}`) ?? 0
                      return (
                        <td key={b.id} className={`n ${v <= p.min_stock ? 'font-bold text-brand' : ''}`}>{v}</td>
                      )
                    })}
                    {user.isOwner && (
                      <td className="n"><Link href={`/produk/${p.id}`} className="btn btn-sm">Ubah</Link></td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
