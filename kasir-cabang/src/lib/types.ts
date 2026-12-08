export type Role = 'owner' | 'kasir'

export type Branch = { id: string; code: string; name: string; address: string | null }

export type Profile = {
  id: string
  full_name: string
  username: string
  role: Role
  branch_id: string | null
  active: boolean
}

export type Product = {
  id: string
  sku: string | null
  barcode: string | null
  name: string
  category: string | null
  unit: string
  retail_price: number
  wholesale_price: number
  wholesale_min_qty: number
  min_stock: number
  active: boolean
}

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string }
