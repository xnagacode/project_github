/** Karyawan login dengan username; di Supabase Auth disimpan sebagai email sintetis. */
export const EMPLOYEE_EMAIL_DOMAIN = process.env.EMPLOYEE_EMAIL_DOMAIN || 'karyawan.example.com'

export function normalizeUsername(u: string) {
  return u.trim().toLowerCase()
}

export function loginEmail(input: string) {
  const v = normalizeUsername(input)
  return v.includes('@') ? v : `${v}@${EMPLOYEE_EMAIL_DOMAIN}`
}

export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/
