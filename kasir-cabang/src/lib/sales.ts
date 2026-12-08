import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ReceiptSale } from '@/components/receipt'

const SALE_SELECT =
  'id, no, created_at, subtotal, discount, total, payment_method, paid, change, status, void_reason, voided_at, branch_id, ' +
  'branch:branches(name, address), cashier:profiles!sales_cashier_id_fkey(full_name), ' +
  'items:sale_items(product_id, product_name, qty, price_tier, unit_price, line_total)'

export type SaleDetail = ReceiptSale & { id: string; branch_id: string; void_reason: string | null; voided_at: string | null }

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v)

export async function getSale(supabase: SupabaseClient, id: string): Promise<SaleDetail | null> {
  const { data } = await supabase.from('sales').select(SALE_SELECT).eq('id', id).maybeSingle()
  if (!data) return null
  const d = data as unknown as SaleDetail & { branch: unknown; cashier: unknown }
  return {
    ...d,
    branch: one(d.branch as ReceiptSale['branch'] | ReceiptSale['branch'][]),
    cashier: one(d.cashier as ReceiptSale['cashier'] | ReceiptSale['cashier'][]),
  }
}
