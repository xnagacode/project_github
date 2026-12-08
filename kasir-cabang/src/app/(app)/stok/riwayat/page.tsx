import { Suspense } from 'react'
import { requireUser, resolveBranch } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { tanggalJam } from '@/lib/format'
import { BranchPicker } from '@/components/branch-picker'
import { Empty, Loading, PageHead } from '@/components/ui'

export const metadata = { title: 'Riwayat mutasi stok' }

const KIND: Record<string, string> = {
  penjualan: 'Penjualan', batal_penjualan: 'Batal penjualan', transfer_keluar: 'Transfer keluar',
  transfer_masuk: 'Transfer masuk', transfer_batal: 'Transfer dibatalkan', stok_masuk: 'Stok masuk', penyesuaian: 'Opname',
}

export default function Page(props: PageProps<'/stok/riwayat'>) {
  return (
    <Suspense fallback={<Loading />}>
      <Riwayat searchParams={props.searchParams} />
    </Suspense>
  )
}

async function Riwayat({ searchParams }: { searchParams: PageProps<'/stok/riwayat'>['searchParams'] }) {
  const user = await requireUser()
  const sp = await searchParams
  const { branch, branches } = await resolveBranch(user, sp.cabang)
  const supabase = await createClient()
  const { data } = await supabase
    .from('stock_movements')
    .select('id, qty_change, qty_after, kind, note, created_at, product:products(name), branch:branches(code), user:profiles(full_name)')
    .eq('branch_id', branch.id)
    .order('created_at', { ascending: false })
    .limit(300)
  type Row = { id: number; qty_change: number; qty_after: number; kind: string; note: string | null; created_at: string; product: { name: string } | null; user: { full_name: string } | null }
  const rows = (data ?? []) as unknown as Row[]

  return (
    <>
      <PageHead title="Riwayat mutasi stok" sub={`${branch.name} · 300 mutasi terbaru`} actions={user.isOwner && <BranchPicker branches={branches} current={branch.code} />} />
      {rows.length === 0 ? (
        <Empty title="Belum ada mutasi" />
      ) : (
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr><th>Waktu</th><th>Produk</th><th>Jenis</th><th className="n">Perubahan</th><th className="n">Stok akhir</th><th>Oleh</th><th>Catatan</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{tanggalJam(r.created_at)}</td>
                  <td>{r.product?.name}</td>
                  <td>{KIND[r.kind] ?? r.kind}</td>
                  <td className={`n font-bold ${r.qty_change < 0 ? 'text-brand' : 'text-ok'}`}>{r.qty_change > 0 ? '+' : ''}{r.qty_change}</td>
                  <td className="n">{r.qty_after}</td>
                  <td>{r.user?.full_name ?? '—'}</td>
                  <td className="text-sm text-mute">{r.note ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
