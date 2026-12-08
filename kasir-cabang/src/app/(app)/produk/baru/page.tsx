import { Suspense } from 'react'
import { requireOwner, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { Loading, PageHead } from '@/components/ui'
import { ProductForm } from '../product-form'

export const metadata = { title: 'Produk baru' }

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <NewProduct />
    </Suspense>
  )
}

async function NewProduct() {
  await requireOwner()
  const supabase = await createClient()
  const [branches, { data: cats }] = await Promise.all([
    getBranches(),
    supabase.from('products').select('category').not('category', 'is', null).limit(1000),
  ])
  const categories = [...new Set((cats ?? []).map((c) => c.category as string))].sort()
  return (
    <>
      <PageHead title="Produk baru" />
      <ProductForm branches={branches} categories={categories} />
    </>
  )
}
