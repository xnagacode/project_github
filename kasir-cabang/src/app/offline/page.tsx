export const metadata = { title: 'Offline' }

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="max-w-sm space-y-3">
        <h1 className="text-4xl font-extrabold">Tidak ada koneksi</h1>
        <p className="text-mute">
          Kasir butuh internet agar stok dan transaksi kedua cabang tetap sinkron. Periksa Wi-Fi atau data seluler,
          lalu coba lagi.
        </p>
        <a href="/kasir" className="btn btn-primary">Coba lagi</a>
      </div>
    </main>
  )
}
