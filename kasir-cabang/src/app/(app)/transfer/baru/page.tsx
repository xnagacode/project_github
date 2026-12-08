import { Suspense } from 'react'
import { requireUser, resolveBranch, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/fetch-all'
import { BranchPicker } from '@/components/branch-picker'
import { Loading, PageHead } from '@/components/ui'
import { TransferForm, type TProduct } from './transfer-form'

export const metadata = { title: 'Kirim stok' }

export default function Page(props: PageProps<'/transfer/baru'>) {
  return (
    <Suspense fallback={<Loading />}>
      <NewTransfer searchParams={props.searchParams} />
    </Suspense>
  )
}

async function NewTransfer({ searchParams }: { searchParams: PageProps<'/transfer/baru'>['searchParams'] }) {
  const user = await requireUser()
  const sp = await searchParams
  const { branch, branches: pickable } = await resolveBranch(user, sp.cabang)
  const all = await getBranches()
  const supabase = await createClient()
  const [products, stock] = await Promise.all([
    fetchAll<{ id: string; name: string; sku: string | null; barcode: string | null; unit: string }>((a, b) =>
      supabase.from('products').select('id, name, sku, barcode, unit').eq('active', true).order('name').range(a, b),
    ),
    fetchAll<{ product_id: string; qty: number }>((a, b) => supabase.from('stock').select('product_id, qty').eq('branch_id', branch.id).range(a, b)),
  ])
  const q = new Map(stock.map((s) => [s.product_id, s.qty]))
  const items: TProduct[] = products.map((p) => ({ ...p, stock: q.get(p.id) ?? 0 })).filter((p) => p.stock > 0)

  return (
    <>
      <PageHead
        title="Kirim stok"
        sub={`Dari ${branch.name}`}
        actions={user.isOwner && <BranchPicker branches={pickable} current={branch.code} />}
      />
      <TransferForm key={branch.id} from={branch} targets={all.filter((b) => b.id !== branch.id)} products={items} />
    </>
  )
}
