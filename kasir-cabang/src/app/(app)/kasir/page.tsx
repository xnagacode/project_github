import { Suspense } from 'react'
import { requireUser, resolveBranch } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/fetch-all'
import { Empty, Loading } from '@/components/ui'
import { Pos, type PosProduct } from './pos'

export const metadata = { title: 'Kasir' }

export default function KasirPage(props: PageProps<'/kasir'>) {
  return (
    <Suspense fallback={<Loading label="Menyiapkan kasir…" />}>
      <Kasir searchParams={props.searchParams} />
    </Suspense>
  )
}

async function Kasir({ searchParams }: { searchParams: PageProps<'/kasir'>['searchParams'] }) {
  const user = await requireUser()
  const sp = await searchParams
  const { branch, branches } = await resolveBranch(user, sp.cabang)
  if (!branch) return <Empty title="Belum ada cabang">Tambahkan cabang di database terlebih dahulu.</Empty>

  const supabase = await createClient()
  const [products, stock] = await Promise.all([
    fetchAll<Omit<PosProduct, 'stock'>>((a, b) =>
      supabase
        .from('products')
        .select('id, sku, barcode, name, category, unit, retail_price, wholesale_price, wholesale_min_qty')
        .eq('active', true)
        .order('name')
        .range(a, b),
    ),
    fetchAll<{ product_id: string; qty: number }>((a, b) =>
      supabase.from('stock').select('product_id, qty').eq('branch_id', branch.id).range(a, b),
    ),
  ])
  const qty = new Map(stock.map((s) => [s.product_id, s.qty]))
  const items: PosProduct[] = products.map((p) => ({
    ...p,
    retail_price: Number(p.retail_price),
    wholesale_price: Number(p.wholesale_price),
    stock: qty.get(p.id) ?? 0,
  }))

  return <Pos key={branch.id} branch={branch} branches={branches} isOwner={user.isOwner} products={items} />
}
