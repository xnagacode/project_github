'use client'

import { useSyncExternalStore } from 'react'

function subscribe(cb: () => void) {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

export function useOnline() {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
}

export function OnlineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div role="status" className="bg-ink px-4 py-2 text-center text-sm font-semibold text-white print:hidden">
      Koneksi terputus. Transaksi tidak bisa disimpan sampai internet kembali.
    </div>
  )
}
