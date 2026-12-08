'use server'

import { refresh } from 'next/cache'
import { requireOwner } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { pesanError } from '@/lib/format'

export type StockFormState = { error?: string; ok?: string; n?: number }

const int = (v: FormDataEntryValue | null) => {
  const s = String(v ?? '').replace(/\D/g, '')
  return s === '' ? NaN : parseInt(s, 10)
}

export async function stockAction(prev: StockFormState, f: FormData): Promise<StockFormState> {
  await requireOwner()
  const mode = String(f.get('mode'))
  const branch = String(f.get('branch'))
  const product = String(f.get('product'))
  const note = String(f.get('note') ?? '').trim()
  const qty = int(f.get('qty'))
  const supabase = await createClient()
  const n = (prev.n ?? 0) + 1

  if (mode === 'masuk') {
    if (!(qty > 0)) return { error: 'Jumlah harus lebih dari 0', n }
    const costRaw = String(f.get('cost') ?? '').replace(/\D/g, '')
    const { data, error } = await supabase.rpc('stock_in', {
      p_branch: branch, p_product: product, p_qty: qty, p_cost: costRaw === '' ? null : Number(costRaw), p_note: note || null,
    })
    if (error) return { error: pesanError(error), n }
    refresh()
    return { ok: `Stok bertambah ${qty}. Stok sekarang ${data}.`, n }
  }
  if (!(qty >= 0)) return { error: 'Isi stok hasil hitung fisik', n }
  const { data, error } = await supabase.rpc('adjust_stock', { p_branch: branch, p_product: product, p_new_qty: qty, p_note: note || null })
  if (error) return { error: pesanError(error), n }
  refresh()
  return { ok: `Stok disesuaikan menjadi ${data}.`, n }
}
