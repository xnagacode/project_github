import { Suspense } from 'react'
import { requireOwner, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { awalBulanWIB, hariIniWIB, isDate, rentangWIB, rupiah } from '@/lib/format'
import { BranchPicker } from '@/components/branch-picker'
import { DateRange } from '@/components/date-range'
import { CsvButton } from '@/components/csv-button'
import { Empty, Loading, PageHead, Stat } from '@/components/ui'

export const metadata = { title: 'Laporan laba' }

type ProfitRow = { product_id: string; sku: string | null; product_name: string; qty: number; qty_grosir: number; revenue: number; cost: number; profit: number; margin: number }
type BranchRow = { branch_id: string; branch_code: string; branch_name: string; transactions: number; gross: number; discount: number; revenue: number; cost: number; profit: number; tunai: number; qris: number; transfer: number }

export default function Page(props: PageProps<'/laporan'>) {
  return (
    <Suspense fallback={<Loading label="Menghitung laba…" />}>
      <Report searchParams={props.searchParams} />
    </Suspense>
  )
}

async function Report({ searchParams }: { searchParams: PageProps<'/laporan'>['searchParams'] }) {
  await requireOwner()
  const sp = await searchParams
  const from = isDate(sp.dari) ? sp.dari : awalBulanWIB()
  const to = isDate(sp.sampai) ? sp.sampai : hariIniWIB()
  const code = String(sp.cabang ?? '')
  const branches = await getBranches()
  const branch = branches.find((b) => b.code === code)
  const { start, end } = rentangWIB(from, to)
  const supabase = await createClient()

  const [{ data: pr, error: e1 }, { data: br, error: e2 }] = await Promise.all([
    supabase.rpc('report_profit_by_product', { p_from: start, p_to: end, p_branch: branch?.id ?? null }),
    supabase.rpc('report_branch_summary', { p_from: start, p_to: end }),
  ])
  if (e1 || e2) return <p className="alert">Gagal memuat laporan: {(e1 ?? e2)!.message}</p>

  const products = ((pr ?? []) as ProfitRow[]).map((r) => ({ ...r, qty: Number(r.qty), revenue: Number(r.revenue), cost: Number(r.cost), profit: Number(r.profit), margin: Number(r.margin) }))
  const allBranches = ((br ?? []) as BranchRow[]).map((r) => ({ ...r, transactions: Number(r.transactions), revenue: Number(r.revenue), cost: Number(r.cost), profit: Number(r.profit), discount: Number(r.discount) }))
  const scope = branch ? allBranches.filter((b) => b.branch_id === branch.id) : allBranches
  const revenue = scope.reduce((a, b) => a + b.revenue, 0)
  const cost = scope.reduce((a, b) => a + b.cost, 0)
  const profit = revenue - cost
  const trx = scope.reduce((a, b) => a + b.transactions, 0)
  const maxProfit = Math.max(1, ...products.map((p) => Math.abs(p.profit)))
  const maxBranch = Math.max(1, ...allBranches.map((b) => b.revenue))
  const best = products[0]
  const loss = products.filter((p) => p.profit < 0)
  const period = from === to ? from : `${from} s/d ${to}`

  const csvRows: (string | number)[][] = [
    ['Produk', 'SKU', 'Qty terjual', 'Qty grosir', 'Penjualan bersih', 'HPP', 'Laba kotor', 'Margin %'],
    ...products.map((p) => [p.product_name, p.sku ?? '', p.qty, Number(p.qty_grosir), p.revenue, p.cost, p.profit, p.margin]),
  ]

  return (
    <>
      <PageHead
        title={profit >= 0 ? `Laba kotor ${rupiah(profit)}` : `Rugi ${rupiah(-profit)}`}
        sub={`${branch ? branch.name : 'Semua cabang'} · ${period}`}
        actions={<CsvButton filename={`laba-per-produk_${branch?.code ?? 'semua'}_${from}_${to}.csv`} rows={csvRows} />}
      />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <DateRange from={from} to={to} keep={{ cabang: code || undefined }} />
        <BranchPicker branches={branches} current={code} allowAll />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Penjualan bersih" value={rupiah(revenue)} note={`${trx} transaksi`} accent />
        <Stat label="Harga pokok (HPP)" value={rupiah(cost)} />
        <Stat label="Laba kotor" value={rupiah(profit)} note={`Margin ${revenue ? Math.round((profit / revenue) * 1000) / 10 : 0}%`} />
        <Stat label="Rata-rata per transaksi" value={rupiah(trx ? revenue / trx : 0)} />
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-1 text-2xl font-extrabold">Per cabang</h2>
          <p className="mb-3 text-sm text-mute">Batang = penjualan bersih; angka kanan = laba kotor.</p>
          <div className="grid gap-3">
            {allBranches.map((b) => (
              <div key={b.branch_id} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                <b>{b.branch_name.replace('Cabang ', '')}</b>
                <div className="h-4 overflow-hidden rounded bg-panel">
                  <div className={`h-full ${branch && branch.id !== b.branch_id ? 'bg-ink/30' : 'bg-brand'}`} style={{ width: `${(b.revenue / maxBranch) * 100}%` }} />
                </div>
                <span className="whitespace-nowrap tabular-nums">{rupiah(b.revenue)} · <b>{rupiah(b.profit)}</b></span>
              </div>
            ))}
          </div>
          <table className="tbl mt-4 text-sm">
            <thead><tr><th>Cabang</th><th className="n">Tunai</th><th className="n">QRIS</th><th className="n">Transfer</th><th className="n">Diskon</th></tr></thead>
            <tbody>
              {allBranches.map((b) => (
                <tr key={b.branch_id}><td>{b.branch_code}</td><td className="n">{rupiah(b.tunai)}</td><td className="n">{rupiah(b.qris)}</td><td className="n">{rupiah(b.transfer)}</td><td className="n">{rupiah(b.discount)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card">
          <h2 className="mb-3 text-2xl font-extrabold">Catatan periode ini</h2>
          <ul className="grid gap-2">
            {best ? <li>Penyumbang laba terbesar: <b>{best.product_name}</b> ({rupiah(best.profit)}, {best.qty} terjual).</li> : <li>Belum ada penjualan.</li>}
            {loss.length > 0 && <li className="text-brand">{loss.length} produk terjual di bawah harga modal: {loss.slice(0, 3).map((p) => p.product_name).join(', ')}{loss.length > 3 ? '…' : ''}. Periksa harga grosir atau diskon.</li>}
            <li>Penjualan grosir: {products.reduce((a, p) => a + Number(p.qty_grosir), 0)} dari {products.reduce((a, p) => a + p.qty, 0)} unit.</li>
            <li className="text-sm text-mute">Laba kotor = penjualan bersih (setelah diskon, dialokasikan per baris) − HPP saat transaksi. Beban operasional seperti sewa dan gaji belum termasuk.</li>
          </ul>
        </section>
      </div>

      <h2 className="mb-3 text-3xl font-extrabold">Laba per produk</h2>
      {products.length === 0 ? (
        <Empty title="Belum ada penjualan">Pada periode dan cabang ini.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr><th>Produk</th><th className="n">Terjual</th><th className="n">Penjualan</th><th className="n">HPP</th><th className="n">Laba kotor</th><th className="min-w-32">Kontribusi</th><th className="n">Margin</th></tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.product_id}>
                  <td><b>{p.product_name}</b>{p.sku && <div className="text-sm text-mute">{p.sku}</div>}</td>
                  <td className="n">{p.qty}{Number(p.qty_grosir) > 0 && <div className="text-xs text-mute">{Number(p.qty_grosir)} grosir</div>}</td>
                  <td className="n">{rupiah(p.revenue)}</td>
                  <td className="n">{rupiah(p.cost)}</td>
                  <td className={`n font-bold ${p.profit < 0 ? 'text-brand' : ''}`}>{rupiah(p.profit)}</td>
                  <td className="align-middle">
                    <div className="h-3 overflow-hidden rounded bg-panel">
                      <div className={`h-full ${p.profit < 0 ? 'bg-brand' : 'bg-ink'}`} style={{ width: `${(Math.abs(p.profit) / maxProfit) * 100}%` }} />
                    </div>
                  </td>
                  <td className="n">{p.margin}%</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td>Total</td><td className="n">{products.reduce((a, p) => a + p.qty, 0)}</td><td className="n">{rupiah(revenue)}</td><td className="n">{rupiah(cost)}</td><td className="n">{rupiah(profit)}</td><td /><td className="n">{revenue ? Math.round((profit / revenue) * 1000) / 10 : 0}%</td></tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  )
}
