'use server'

import { refresh } from 'next/cache'
import { requireUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { pesanError } from '@/lib/format'
import type { ActionResult } from '@/lib/types'

export async function createTransfer(input: {
  from: string
  to: string
  items: { productId: string; qty: number }[]
  note: string
}): Promise<ActionResult<{ no: string }>> {
  await requireUser()
  const items = input.items.filter((i) => i.qty > 0)
  if (!items.length) return { ok: false, error: 'Tambahkan minimal satu barang' }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_transfer', {
    p_from: input.from,
    p_to: input.to,
    p_items: items.map((i) => ({ product_id: i.productId, qty: Math.round(i.qty) })),
    p_note: input.note || null,
  })
  if (error) return { ok: false, error: pesanError(error) }
  refresh()
  return { ok: true, data: { no: (data as { no: string }).no } }
}

export async function closeTransfer(id: string, action: 'terima' | 'batal'): Promise<ActionResult> {
  await requireUser()
  const supabase = await createClient()
  const { error } = await supabase.rpc(action === 'terima' ? 'receive_transfer' : 'cancel_transfer', { p_transfer: id })
  if (error) return { ok: false, error: pesanError(error) }
  refresh()
  return { ok: true }
}
