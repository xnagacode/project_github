import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { requireOwner, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { Loading, PageHead } from '@/components/ui'
import type { Product } from '@/lib/types'
import { ProductForm } from '../product-form'

export const metadata = { title: 'Ubah produk' }

export default function Page(props: PageProps<'/produk/[id]'>) {
  return (
    <Suspense fallback={<Loading />}>
      <EditProduct params={props.params} />
    </Suspense>
  )
}

async function EditProduct({ params }: { params: PageProps<'/produk/[id]'>['params'] }) {
  await requireOwner()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const supabase = await createClient()
  const [{ data: product }, { data: cost }, branches, { data: cats }] = await Promise.all([
    supabase.from('products').select('*').eq('id', id).maybeSingle(),
    supabase.from('product_costs').select('cost_price').eq('product_id', id).maybeSingle(),
    getBranches(),
    supabase.from('products').select('category').not('category', 'is', null).limit(1000),
  ])
  if (!product) notFound()
  const categories = [...new Set((cats ?? []).map((c) => c.category as string))].sort()
  return (
    <>
      <PageHead title="Ubah produk" sub={product.name} />
      <ProductForm product={product as Product} cost={Number(cost?.cost_price ?? 0)} branches={branches} categories={categories} />
    </>
  )
}
