#!/usr/bin/env node
// Membuat akun OWNER pertama. Jalankan sekali setelah migrasi database:
//   node --env-file=.env.local scripts/create-owner.mjs <username> <password> "<Nama Lengkap>"
import { createClient } from '@supabase/supabase-js'

const [username, password, fullName] = process.argv.slice(2)
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
const domain = process.env.EMPLOYEE_EMAIL_DOMAIN || 'karyawan.example.com'

if (!username || !password || !fullName) {
  console.error('Pemakaian: node --env-file=.env.local scripts/create-owner.mjs <username> <password> "<Nama Lengkap>"')
  process.exit(1)
}
if (!url || !key) {
  console.error('Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local')
  process.exit(1)
}
if (password.length < 8) {
  console.error('Password minimal 8 karakter')
  process.exit(1)
}

const u = username.trim().toLowerCase()
const email = u.includes('@') ? u : `${u}@${domain}`
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } })
if (error) {
  console.error('Gagal membuat user:', error.message)
  process.exit(1)
}
const { error: pe } = await admin.from('profiles').insert({ id: data.user.id, full_name: fullName, username: u.split('@')[0], role: 'owner' })
if (pe) {
  await admin.auth.admin.deleteUser(data.user.id)
  console.error('Gagal membuat profil:', pe.message)
  process.exit(1)
}
console.log(`Owner "${fullName}" dibuat. Login dengan username: ${u.split('@')[0]}`)
