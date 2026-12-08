'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { loginEmail } from '@/lib/employee-email'

export type LoginState = { error?: string; username?: string }

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get('username') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  if (!username || !password) return { error: 'Isi username dan password', username }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(username), password })
  if (error) {
    const msg = /banned/i.test(error.message)
      ? 'Akun ini dinonaktifkan. Hubungi owner.'
      : 'Username atau password salah'
    return { error: msg, username }
  }
  redirect('/kasir')
}
