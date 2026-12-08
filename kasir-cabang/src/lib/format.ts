export const TZ = 'Asia/Jakarta' // Aceh & Jakarta sama-sama WIB (UTC+7)

export function rupiah(n: number | string | null | undefined) {
  const v = Number(n ?? 0)
  return (v < 0 ? '-' : '') + 'Rp' + Math.round(Math.abs(v)).toLocaleString('id-ID')
}

export function angka(n: number | string | null | undefined) {
  return Number(n ?? 0).toLocaleString('id-ID')
}

export function tanggalJam(iso: string) {
  return new Date(iso).toLocaleString('id-ID', {
    timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export function tanggal(iso: string) {
  return new Date(iso).toLocaleDateString('id-ID', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' })
}

/** 'YYYY-MM-DD' hari ini menurut WIB. */
export function hariIniWIB(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5)
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export function awalBulanWIB() {
  return hariIniWIB().slice(0, 8) + '01'
}

/** Batas [dari, sampai) dalam ISO untuk rentang tanggal WIB inklusif. */
export function rentangWIB(from: string, to: string) {
  const start = new Date(`${from}T00:00:00+07:00`)
  const end = new Date(new Date(`${to}T00:00:00+07:00`).getTime() + 864e5)
  return { start: start.toISOString(), end: end.toISOString() }
}

export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

/** Pesan error Postgres/Supabase → kalimat yang ramah. */
export function pesanError(e: { message?: string; code?: string } | null | undefined) {
  if (!e) return 'Terjadi kesalahan'
  if (e.code === '23505') return 'Data sudah ada (SKU, barcode, atau username dipakai produk/karyawan lain)'
  if (e.code === '42501') return e.message?.startsWith('permission denied') ? 'Anda tidak punya izin untuk tindakan ini' : e.message!
  return e.message || 'Terjadi kesalahan'
}
