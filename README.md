# Kasir & Akuntansi Kios Pomade

Aplikasi kasir (POS) + pembukuan sederhana untuk kios pomade, dalam satu file `index.html`.
Buka langsung di browser (Chrome/Edge/Firefox), tanpa instalasi dan tanpa server.

## Fitur
- **Kasir**: rak produk berbentuk kaleng, cari/scan SKU lalu Enter, filter kategori, diskon, bayar Tunai/QRIS/Transfer, hitung kembalian, struk (salin/cetak).
- **Produk & stok**: tambah/ubah/hapus produk, restok (HPP rata-rata tertimbang), stok opname, peringatan stok minimum, nilai persediaan.
- **Pengeluaran**: sewa, listrik, gaji, kemasan, promosi, dll., dibayar tunai atau transfer.
- **Riwayat**: semua transaksi, lihat ulang struk, batalkan transaksi (stok kembali).
- **Laporan**: laba rugi, arus kas (Kas vs Bank/QRIS), grafik penjualan, produk terlaris.
- **Jurnal & neraca**: jurnal umum otomatis (double-entry), neraca saldo, neraca (aset = modal + laba).
- **Pengaturan**: nama toko, alamat, pesan struk, modal awal, cadangan/pulihkan JSON, data contoh.
- Ekspor CSV untuk penjualan, pengeluaran, produk, jurnal, dan laba rugi.

## Penyimpanan data
Saat dibuka sebagai file biasa, data tersimpan di `localStorage` browser perangkat itu.
Rutin gunakan **Pengaturan → Salin cadangan** agar data aman.
