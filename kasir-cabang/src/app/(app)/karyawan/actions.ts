'use server'

import { refresh } from 'next/cache'
import { requireOwner } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { loginEmail, normalizeUsername, USERNAME_RE } from '@/lib/employee-email'
import { pesanError } from '@/lib/format'

export type EmpState = { error?: string; ok?: string; n?: number }

export async function createEmployee(prev: EmpState, f: FormData): Promise<EmpState> {
  await requireOwner()
  const n = (prev.n ?? 0) + 1
  const full_name = String(f.get('full_name') ?? '').trim()
  const username = normalizeUsername(String(f.get('username') ?? ''))
  const password = String(f.get('password') ?? '')
  const role = f.get('role') === 'owner' ? 'owner' : 'kasir'
  const branch_id = String(f.get('branch_id') ?? '') || null

  if (!full_name) return { error: 'Nama wajib diisi', n }
  if (!USERNAME_RE.test(username)) return { error: 'Username 3–32 karakter: huruf kecil, angka, titik, strip', n }
  if (password.length < 8) return { error: 'Password minimal 8 karakter', n }
  if (role === 'kasir' && !branch_id) return { error: 'Pilih cabang untuk kasir', n }

  const admin = createAdminClient()
  const { data, error } = await admin.auth.admin.createUser({
    email: loginEmail(username),
    password,
    email_confirm: true,
    user_metadata: { full_name },
  })
  if (error) {
    return { error: /already|registered|exists/i.test(error.message) ? 'Username sudah dipakai' : error.message, n }
  }
  const { error: pe } = await admin.from('profiles').insert({
    id: data.user.id, full_name, username, role, branch_id: role === 'owner' ? null : branch_id,
  })
  if (pe) {
    await admin.auth.admin.deleteUser(data.user.id)
    return { error: pesanError(pe), n }
  }
  refresh()
  return { ok: `Akun ${username} dibuat. Berikan username dan password ke ${full_name}.`, n }
}

export async function updateEmployee(prev: EmpState, f: FormData): Promise<EmpState> {
  const me = await requireOwner()
  const n = (prev.n ?? 0) + 1
  const id = String(f.get('id'))
  const role = f.get('role') === 'owner' ? 'owner' : 'kasir'
  const branch_id = String(f.get('branch_id') ?? '') || null
  const active = f.get('active') === 'on'
  const password = String(f.get('password') ?? '')

  if (id === me.id && (!active || role !== 'owner')) return { error: 'Anda tidak bisa menonaktifkan atau menurunkan peran akun sendiri', n }
  if (role === 'kasir' && !branch_id) return { error: 'Kasir harus punya cabang', n }
  if (password && password.length < 8) return { error: 'Password baru minimal 8 karakter', n }

  const admin = createAdminClient()
  const { error } = await admin.from('profiles').update({ role, branch_id: role === 'owner' ? null : branch_id, active }).eq('id', id)
  if (error) return { error: pesanError(error), n }
  const { error: ae } = await admin.auth.admin.updateUserById(id, {
    ban_duration: active ? 'none' : '876000h',
    ...(password ? { password } : {}),
  })
  if (ae) return { error: ae.message, n }
  refresh()
  return { ok: password ? 'Tersimpan, password diganti.' : 'Tersimpan.', n }
}
