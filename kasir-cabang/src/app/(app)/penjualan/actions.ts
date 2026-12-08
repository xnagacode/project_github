'use server'

import { refresh } from 'next/cache'
import { requireOwner } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { pesanError } from '@/lib/format'

export type VoidState = { error?: string }

export async function voidSale(_prev: VoidState, f: FormData): Promise<VoidState> {
  await requireOwner()
  const reason = String(f.get('reason') ?? '').trim()
  if (!reason) return { error: 'Tulis alasan pembatalan' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('void_sale', { p_sale: String(f.get('id')), p_reason: reason })
  if (error) return { error: pesanError(error) }
  refresh()
  return {}
}
