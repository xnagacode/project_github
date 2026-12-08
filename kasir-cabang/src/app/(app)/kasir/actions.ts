'use server'

import { refresh } from 'next/cache'
import { requireUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { getSale, type SaleDetail } from '@/lib/sales'
import { pesanError } from '@/lib/format'
import type { ActionResult } from '@/lib/types'

export type SaleInput = {
  branchId: string
  items: { productId: string; qty: number; tier: 'eceran' | 'grosir' | null }[]
  discount: number
  method: 'tunai' | 'qris' | 'transfer'
  paid: number | null
  clientRef: string
}

export async function createSale(input: SaleInput): Promise<ActionResult<SaleDetail>> {
  await requireUser()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_sale', {
    p_branch: input.branchId,
    p_items: input.items.map((i) => ({ product_id: i.productId, qty: Math.round(i.qty), tier: i.tier })),
    p_discount: Math.max(0, Math.round(input.discount || 0)),
    p_method: input.method,
    p_paid: input.paid,
    p_client_ref: input.clientRef,
  })
  if (error) return { ok: false, error: pesanError(error) }
  const sale = await getSale(supabase, (data as { id: string }).id)
  if (!sale) return { ok: false, error: 'Transaksi tersimpan, tapi struk gagal dimuat. Lihat di menu Penjualan.' }
  refresh()
  return { ok: true, data: sale }
}
