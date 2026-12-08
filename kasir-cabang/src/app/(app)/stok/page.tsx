import { Suspense } from 'react'
import Link from 'next/link'
import { requireUser, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/fetch-all'
import { rupiah } from '@/lib/format'
import { Empty, Loading, PageHead, Stat } from '@/components/ui'
import { StockButtons } from './stock-dialog'

export const metadata = { title: 'Stok' }

export default function StokPage(props: PageProps<'/stok'>) {
  return (
    <Suspense fallback={<Loading />}>
      <Stok searchParams={props.searchParams} />
    </Suspense>
  )
}

async function Stok({ searchParams }: { searchParams: PageProps<'/stok'>['searchParams'] }) {
  const user = await requireUser()
  const sp = await searchParams
  const q = String(sp.q ?? '').trim().toLowerCase()
  const lowOnly = sp.menipis === '1'
  const supabase = await createClient()
  const branches = await getBranches()

  const [products, stock, costs] = await Promise.all([
    fetchAll<{ id: string; name: string; sku: string | null; barcode: string | null; unit: string; min_stock: number }>((a, b) =>
      supabase.from('products').select('id, name, sku, barcode, unit, min_stock').eq('active', true).order('name').range(a, b),
    ),
    fetchAll<{ branch_id: string; product_id: string; qty: number }>((a, b) =>
      supabase.from('stock').select('branch_id, product_id, qty').range(a, b),
    ),
    user.isOwner
      ? fetchAll<{ product_id: string; cost_price: number }>((a, b) => supabase.from('product_costs').select('product_id, cost_price').range(a, b))
      : Promise.resolve([]),
  ])
  const qty: Record<string, Record<string, number>> = {}
  for (const s of stock) (qty[s.product_id] ??= {})[s.branch_id] = s.qty
  const cost = new Map(costs.map((c) => [c.product_id, Number(c.cost_price)]))

  const isLow = (p: { id: string; min_stock: number }) => branches.some((b) => (qty[p.id]?.[b.id] ?? 0) <= p.min_stock)
  const rows = products.filter(
    (p) => (!q || `${p.name} ${p.sku ?? ''} ${p.barcode ?? ''}`.toLowerCase().includes(q)) && (!lowOnly || isLow(p)),
  )
  const lowCount = products.filter(isLow).length
  const perBranch = branches.map((b) => ({
    b,
    units: products.reduce((a, p) => a + (qty[p.id]?.[b.id] ?? 0), 0),
    value: products.reduce((a, p) => a + (qty[p.id]?.[b.id] ?? 0) * (cost.get(p.id) ?? 0), 0),
  }))
  const myBranch = user.branch?.id

  return (
    <>
      <PageHead
        title="Stok per cabang"
        sub={user.isOwner ? 'Tambah stok dari supplier atau sesuaikan dengan hitungan fisik.' : 'Stok semua cabang (hanya baca).'}
        actions={<Link href="/stok/riwayat" className="btn">Riwayat mutasi</Link>}
      />
      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        {perBranch.map(({ b, units, value }) => (
          <Stat key={b.id} label={b.name} value={`${units.toLocaleString('id-ID')} unit`} note={user.isOwner ? `Nilai modal ${rupiah(value)}` : undefined} accent={b.id === myBranch} />
        ))}
        <Stat label="Perlu restok" value={String(lowCount)} note="produk di bawah batas di salah satu cabang" />
      </div>
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input className="input max-w-md" type="search" name="q" defaultValue={q} placeholder="Cari produk" aria-label="Cari produk" />
        <label className="chip gap-2">
          <input type="checkbox" name="menipis" value="1" defaultChecked={lowOnly} /> Hanya yang menipis
        </label>
        <button className="btn">Terapkan</button>
      </form>
      {rows.length === 0 ? (
        <Empty title="Tidak ada produk">Ubah pencarian atau tambahkan produk.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>Produk</th>
                {branches.map((b) => <th key={b.id} className="n">{b.code}</th>)}
                <th className="n">Total</th>
                {user.isOwner && <th />}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const total = branches.reduce((a, b) => a + (qty[p.id]?.[b.id] ?? 0), 0)
                return (
                  <tr key={p.id}>
                    <td>
                      <b>{p.name}</b>
                      <div className="text-sm text-mute">{p.sku ?? p.barcode ?? '—'} · batas {p.min_stock}</div>
                    </td>
                    {branches.map((b) => {
                      const v = qty[p.id]?.[b.id] ?? 0
                      return (
                        <td key={b.id} className="n">
                          <span className={v <= p.min_stock ? 'pill pill-bad' : ''}>{v}</span>
                        </td>
                      )
                    })}
                    <td className="n font-bold">{total}</td>
                    {user.isOwner && (
                      <td>
                        <StockButtons product={{ id: p.id, name: p.name, unit: p.unit, qty: qty[p.id] ?? {} }} branches={branches} />
                      </td>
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
