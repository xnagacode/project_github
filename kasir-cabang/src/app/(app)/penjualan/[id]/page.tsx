import { Suspense } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { getSale } from '@/lib/sales'
import { tanggalJam } from '@/lib/format'
import { Receipt } from '@/components/receipt'
import { PrintButton } from '@/components/print-button'
import { Loading, PageHead } from '@/components/ui'
import { VoidForm } from '../void-form'

export const metadata = { title: 'Detail penjualan' }

export default function Page(props: PageProps<'/penjualan/[id]'>) {
  return (
    <Suspense fallback={<Loading />}>
      <Detail params={props.params} />
    </Suspense>
  )
}

async function Detail({ params }: { params: PageProps<'/penjualan/[id]'>['params'] }) {
  const user = await requireUser()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const supabase = await createClient()
  const sale = await getSale(supabase, id)
  if (!sale) notFound()
  return (
    <>
      <PageHead
        title={sale.no}
        sub={sale.status === 'batal' ? `Dibatalkan ${sale.voided_at ? tanggalJam(sale.voided_at) : ''} · ${sale.void_reason ?? ''}` : `${sale.branch?.name} · ${tanggalJam(sale.created_at)}`}
        actions={<><PrintButton /><Link href="/penjualan" className="btn">Kembali</Link></>}
      />
      <div className="grid items-start gap-6 md:grid-cols-[360px_minmax(0,1fr)]">
        <Receipt sale={sale} />
        <div className="grid gap-4">
          {user.isOwner && sale.status === 'selesai' && <VoidForm id={sale.id} />}
          {sale.status === 'batal' && <p className="alert">Transaksi ini dibatalkan dan stoknya sudah dikembalikan.</p>}
        </div>
      </div>
    </>
  )
}
