import { Suspense } from 'react'
import Link from 'next/link'
import { requireUser, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { hariIniWIB, isDate, rentangWIB, rupiah, tanggalJam } from '@/lib/format'
import { BranchPicker } from '@/components/branch-picker'
import { DateRange } from '@/components/date-range'
import { Empty, Loading, PageHead, Stat } from '@/components/ui'

export const metadata = { title: 'Penjualan' }

export default function Page(props: PageProps<'/penjualan'>) {
  return (
    <Suspense fallback={<Loading />}>
      <Sales searchParams={props.searchParams} />
    </Suspense>
  )
}

async function Sales({ searchParams }: { searchParams: PageProps<'/penjualan'>['searchParams'] }) {
  const user = await requireUser()
  const sp = await searchParams
  const from = isDate(sp.dari) ? sp.dari : hariIniWIB()
  const to = isDate(sp.sampai) ? sp.sampai : from
  const branches = await getBranches()
  const code = user.isOwner ? String(sp.cabang ?? '') : (user.branch?.code ?? '')
  const branch = branches.find((b) => b.code === code)
  const { start, end } = rentangWIB(from, to)

  const supabase = await createClient()
  let qb = supabase
    .from('sales')
    .select('id, no, created_at, total, discount, payment_method, status, branch:branches(code), cashier:profiles!sales_cashier_id_fkey(full_name), items:sale_items(qty)')
    .gte('created_at', start)
    .lt('created_at', end)
    .order('created_at', { ascending: false })
    .limit(500)
  if (branch) qb = qb.eq('branch_id', branch.id)
  const { data } = await qb
  type Row = { id: string; no: string; created_at: string; total: number; discount: number; payment_method: string; status: string; branch: { code: string } | null; cashier: { full_name: string } | null; items: { qty: number }[] }
  const rows = (data ?? []) as unknown as Row[]
  const ok = rows.filter((r) => r.status === 'selesai')
  const sum = (m?: string) => ok.filter((r) => !m || r.payment_method === m).reduce((a, r) => a + Number(r.total), 0)

  return (
    <>
      <PageHead
        title="Penjualan"
        sub={`${branch ? branch.name : 'Semua cabang'} · ${from === to ? from : `${from} s/d ${to}`}`}
        actions={user.isOwner && <BranchPicker branches={branches} current={code} allowAll />}
      />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <DateRange from={from} to={to} keep={{ cabang: user.isOwner ? code : undefined }} />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Omzet bersih" value={rupiah(sum())} note={`${ok.length} transaksi`} accent />
        <Stat label="Tunai" value={rupiah(sum('tunai'))} />
        <Stat label="QRIS" value={rupiah(sum('qris'))} />
        <Stat label="Transfer" value={rupiah(sum('transfer'))} />
      </div>
      {rows.length === 0 ? (
        <Empty title="Belum ada transaksi">Pada rentang tanggal ini.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr><th>Waktu</th><th>No. struk</th>{!branch && <th>Cabang</th>}<th>Kasir</th><th className="n">Item</th><th>Bayar</th><th className="n">Total</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={r.status === 'batal' ? 'text-mute line-through' : ''}>
                  <td className="whitespace-nowrap">{tanggalJam(r.created_at)}</td>
                  <td><Link href={`/penjualan/${r.id}`} className="font-semibold text-brand underline-offset-2 hover:underline">{r.no}</Link></td>
                  {!branch && <td>{r.branch?.code}</td>}
                  <td>{r.cashier?.full_name}</td>
                  <td className="n">{r.items.reduce((a, i) => a + i.qty, 0)}</td>
                  <td className="capitalize">{r.payment_method}{r.status === 'batal' ? ' · batal' : ''}</td>
                  <td className="n">{rupiah(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 500 && <p className="mt-2 text-sm text-mute">Menampilkan 500 transaksi terbaru; persempit rentang tanggal.</p>}
        </div>
      )}
    </>
  )
}
