import 'server-only'
import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Branch, Profile } from '@/lib/types'

export type CurrentUser = Profile & { branch: Branch | null; isOwner: boolean }

/** Data Access Layer: satu-satunya tempat membaca sesi + profil (di-memo per request). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const uid = data?.claims?.sub
  if (!uid) return null
  const { data: p } = await supabase
    .from('profiles')
    .select('id, full_name, username, role, branch_id, active, branch:branches(id, code, name, address)')
    .eq('id', uid)
    .maybeSingle()
  if (!p || !p.active) return null
  const branch = (Array.isArray(p.branch) ? p.branch[0] : p.branch) as Branch | null
  return { ...(p as unknown as Profile), branch: branch ?? null, isOwner: p.role === 'owner' }
})

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) redirect('/logout')
  return user
}

export async function requireOwner() {
  const user = await requireUser()
  if (!user.isOwner) redirect('/kasir')
  return user
}

export const getBranches = cache(async (): Promise<Branch[]> => {
  const supabase = await createClient()
  const { data } = await supabase.from('branches').select('id, code, name, address').order('code')
  return data ?? []
})

/**
 * Cabang aktif untuk halaman: kasir selalu cabangnya sendiri; owner boleh memilih
 * lewat ?cabang=KODE (default cabang pertama).
 */
export async function resolveBranch(user: CurrentUser, code?: string | string[]) {
  const branches = await getBranches()
  if (!user.isOwner) return { branch: user.branch!, branches: user.branch ? [user.branch] : [] }
  const c = Array.isArray(code) ? code[0] : code
  const branch = branches.find((b) => b.code === c) ?? branches[0]
  return { branch, branches }
}
