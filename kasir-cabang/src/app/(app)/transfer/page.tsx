import { Suspense } from 'react'
import Link from 'next/link'
import { requireUser, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { tanggalJam } from '@/lib/format'
import { Empty, Loading, PageHead } from '@/components/ui'
import { TransferActions } from './transfer-actions'

export const metadata = { title: 'Transfer stok' }

const STATUS: Record<string, { l: string; c: string }> = {
  dikirim: { l: 'Dalam perjalanan', c: 'pill-warn' },
  diterima: { l: 'Diterima', c: 'pill-ok' },
  batal: { l: 'Dibatalkan', c: 'pill-bad' },
}

export default function Page(props: PageProps<'/transfer'>) {
  return (
    <Suspense fallback={<Loading />}>
      <Transfers searchParams={props.searchParams} />
    </Suspense>
  )
}

async function Transfers({ searchParams }: { searchParams: PageProps<'/transfer'>['searchParams'] }) {
  const user = await requireUser()
  const sp = await searchParams
  const status = ['dikirim', 'diterima', 'batal'].includes(String(sp.status)) ? String(sp.status) : ''
  const supabase = await createClient()
  const branches = await getBranches()
  const name = new Map(branches.map((b) => [b.id, b.name]))

  let qb = supabase
    .from('stock_transfers')
    .select('id, no, from_branch, to_branch, status, note, created_at, closed_at, creator:profiles!stock_transfers_created_by_fkey(full_name), items:stock_transfer_items(product_name, qty)')
    .order('created_at', { ascending: false })
    .limit(100)
  if (status) qb = qb.eq('status', status)
  const { data } = await qb
  type Row = { id: string; no: string; from_branch: string; to_branch: string; status: string; note: string | null; created_at: string; closed_at: string | null; creator: { full_name: string } | null; items: { product_name: string; qty: number }[] }
  const rows = (data ?? []) as unknown as Row[]
  const mine = user.branch?.id
  const incoming = rows.filter((r) => r.status === 'dikirim' && (user.isOwner || r.to_branch === mine)).length

  const tabs = [['', 'Semua'], ['dikirim', 'Dalam perjalanan'], ['diterima', 'Diterima'], ['batal', 'Dibatalkan']]
  return (
    <>
      <PageHead
        title="Transfer stok"
        sub={incoming ? `${incoming} kiriman menunggu diterima` : 'Pindahkan stok antar cabang. Stok asal berkurang saat dikirim, stok tujuan bertambah saat diterima.'}
        actions={<Link href="/transfer/baru" className="btn btn-primary">+ Kirim stok</Link>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map(([v, l]) => (
          <Link key={v} href={v ? `/transfer?status=${v}` : '/transfer'} className="chip" aria-current={status === v ? 'true' : undefined}>{l}</Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <Empty title="Belum ada transfer" />
      ) : (
        <div className="grid gap-3">
          {rows.map((r) => {
            const s = STATUS[r.status]
            const units = r.items.reduce((a, i) => a + i.qty, 0)
            return (
              <article key={r.id} className="card grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <b>{r.no}</b>
                    <span className={`pill ${s.c}`}>{s.l}</span>
                  </div>
                  <p className="display mt-1 text-2xl font-extrabold">
                    {name.get(r.from_branch)} → {name.get(r.to_branch)}
                  </p>
                  <p className="text-sm text-mute">
                    {tanggalJam(r.created_at)} · {r.creator?.full_name} · {r.items.length} produk, {units} unit
                    {r.note ? ` · ${r.note}` : ''}
                  </p>
                  <p className="mt-2 text-sm">{r.items.map((i) => `${i.product_name} ×${i.qty}`).join(', ')}</p>
                </div>
                {r.status === 'dikirim' && (
                  <TransferActions
                    id={r.id}
                    no={r.no}
                    canReceive={user.isOwner || r.to_branch === mine}
                    canCancel={user.isOwner || r.from_branch === mine}
                  />
                )}
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
