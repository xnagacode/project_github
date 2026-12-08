'use server'

import { redirect } from 'next/navigation'
import { requireOwner, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { pesanError } from '@/lib/format'

export type ProductFormState = { error?: string }

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const num = (f: FormData, k: string) => {
  const v = str(f, k).replace(/[^\d.]/g, '')
  return v === '' ? NaN : Number(v)
}

export async function saveProduct(_prev: ProductFormState, f: FormData): Promise<ProductFormState> {
  await requireOwner()
  const id = str(f, 'id')
  const row = {
    name: str(f, 'name'),
    sku: str(f, 'sku') || null,
    barcode: str(f, 'barcode') || null,
    category: str(f, 'category') || null,
    unit: str(f, 'unit') || 'pcs',
    retail_price: num(f, 'retail_price'),
    wholesale_price: num(f, 'wholesale_price'),
    wholesale_min_qty: Math.round(num(f, 'wholesale_min_qty')),
    min_stock: Math.round(num(f, 'min_stock')),
    active: f.get('active') === 'on',
    updated_at: new Date().toISOString(),
  }
  const cost = num(f, 'cost_price')

  if (!row.name) return { error: 'Nama produk wajib diisi' }
  if (!(row.retail_price >= 0) || !(row.wholesale_price >= 0) || !(cost >= 0)) return { error: 'Isi harga modal, eceran, dan grosir dengan angka' }
  if (!(row.wholesale_min_qty >= 1)) return { error: 'Minimal qty grosir paling sedikit 1' }
  if (!(row.min_stock >= 0)) row.min_stock = 0

  const supabase = await createClient()
  let productId = id
  if (id) {
    const { error } = await supabase.from('products').update(row).eq('id', id)
    if (error) return { error: pesanError(error) }
  } else {
    const { data, error } = await supabase.from('products').insert(row).select('id').single()
    if (error) return { error: pesanError(error) }
    productId = data.id
  }
  const { error: ce } = await supabase
    .from('product_costs')
    .upsert({ product_id: productId, cost_price: cost, updated_at: new Date().toISOString() })
  if (ce) return { error: pesanError(ce) }

  if (!id) {
    for (const b of await getBranches()) {
      const q = Math.round(num(f, `stock_${b.id}`))
      if (q > 0) {
        const { error } = await supabase.rpc('stock_in', { p_branch: b.id, p_product: productId, p_qty: q, p_cost: null, p_note: 'Stok awal' })
        if (error) return { error: `Produk tersimpan, tapi stok awal ${b.name} gagal: ${pesanError(error)}` }
      }
    }
  }
  redirect('/produk')
}
