# Kasir Kios Pomade — 2 cabang (Aceh & Jakarta)

Web app kasir + pembukuan untuk toko dengan dua cabang. Dibangun dengan **Next.js 16** (App Router,
Server Actions, Cache Components) dan **Supabase** (Postgres + Auth). Bisa dipasang di Android sebagai **PWA**.

## Fitur tahap 1

| Fitur | Keterangan |
|---|---|
| Login karyawan + peran | Login pakai **username**. **Owner**: semua cabang, harga modal, laporan, kelola karyawan. **Kasir**: hanya cabangnya sendiri. |
| Produk 3 harga | Harga **modal** (hanya owner), **eceran**, **grosir** + minimal qty grosir. Kasir otomatis memakai harga grosir bila qty ≥ minimal. |
| Kasir + scan barcode | Scanner USB/Bluetooth (mode keyboard: scan → Enter) **dan** kamera HP (BarcodeDetector bawaan Chrome Android, fallback ZXing). Diskon, Tunai/QRIS/Transfer, kembalian, struk 58 mm. |
| Stok per cabang | Stok terpisah per cabang, stok masuk (HPP rata-rata tertimbang), stok opname, riwayat mutasi lengkap. |
| Transfer stok | Kirim → stok asal berkurang (dalam perjalanan); cabang tujuan **Terima** → stok bertambah; bisa dibatalkan. |
| Laporan laba per produk | Penjualan bersih (diskon dialokasikan per baris), HPP saat transaksi, laba kotor, margin; ringkasan per cabang & metode bayar; unduh CSV. |
| PWA | Manifest, ikon (termasuk maskable), service worker, tombol "Pasang aplikasi", halaman offline. |

### Keamanan data
- Semua tabel memakai **Row Level Security**. Kasir tidak bisa membaca transaksi cabang lain.
- Harga modal ada di tabel terpisah (`product_costs`), hanya owner. Kolom `sale_items.cost_price` tidak diberikan ke klien.
- Stok, penjualan, dan transfer **hanya** berubah lewat fungsi Postgres (`create_sale`, `create_transfer`, …) yang atomik,
  mengunci baris stok, menolak stok minus, dan mencatat setiap mutasi.
- Harga dihitung ulang di database. Kasir tidak bisa memaksa harga grosir di bawah minimal qty.
- `client_ref` mencegah transaksi tercatat dua kali saat koneksi HP putus-sambung.

## Menyiapkan

### 1. Buat project Supabase
1. Buat project di [supabase.com](https://supabase.com) (region Singapore paling dekat).
2. **SQL Editor** → tempel isi `supabase/migrations/20261208000000_init.sql` → **Run**.
   Ini membuat tabel, RLS, fungsi, dan dua cabang (ACH, JKT). Ubah alamat cabang di tabel `branches` bila perlu.
3. **Authentication → Sign In / Providers**: matikan **Allow new users to sign up**. Akun hanya dibuat oleh owner.

### 2. Environment
```bash
cp .env.example .env.local   # isi URL, anon key, dan service role key dari Project Settings → API
npm install
```
`SUPABASE_SERVICE_ROLE_KEY` rahasia: hanya taruh di server (Vercel env / `.env.local`), jangan diberi awalan `NEXT_PUBLIC_`.

### 3. Buat owner pertama
```bash
node --env-file=.env.local scripts/create-owner.mjs owner PasswordKuat123 "Nama Pemilik"
```
Login sebagai owner, lalu buat akun kasir di menu **Karyawan**, dan tambah produk di menu **Produk**.

### 4. Jalankan / deploy
```bash
npm run dev        # http://localhost:3000
npm run build && npm start
```
Deploy paling mudah ke **Vercel**: import repo, set *Root Directory* ke `kasir-cabang`, isi 3–4 environment variable di atas.

## Memasang di Android
1. Buka alamat aplikasi (harus **HTTPS**, misalnya domain Vercel) di **Chrome Android**.
2. Ketuk **Pasang aplikasi** di header, atau menu ⋮ → **Instal aplikasi / Tambahkan ke layar utama**.
3. Aplikasi terbuka layar penuh seperti aplikasi biasa. Izinkan kamera saat pertama kali scan.

Tips perangkat:
- **Scanner Bluetooth/USB** cukup dipasangkan sebagai keyboard; arahkan kursor ke kotak pencarian kasir.
- **Printer thermal 58 mm**: tombol *Cetak struk* memakai dialog cetak Android (mis. lewat aplikasi RawBT / plugin printer).
- Kasir butuh internet agar stok kedua cabang sinkron. Saat offline, tombol Bayar dinonaktifkan dan muncul peringatan.

## Pengembangan lokal dengan Supabase CLI
```bash
npx supabase start -x studio,imgproxy,storage-api,realtime,edge-runtime,logflare,vector,supavisor,postgres-meta,mailpit
# salin API_URL, ANON_KEY, SERVICE_ROLE_KEY ke .env.local
```

### Tes database
`supabase/tests/flow_test.sql` menguji alur penjualan, grosir, stok minus, transfer, void, laporan, dan RLS.
Bisa dijalankan di Postgres 15+ kosong:
```bash
psql -d tes -f supabase/tests/auth_stub.sql -f supabase/migrations/20261208000000_init.sql -f supabase/tests/flow_test.sql
```

## Struktur
```
src/app/login, logout          autentikasi
src/app/(app)/kasir            layar kasir (pos.tsx) + server action create_sale
src/app/(app)/produk           daftar & form produk (3 harga, stok awal)
src/app/(app)/stok             stok per cabang, stok masuk, opname, riwayat mutasi
src/app/(app)/transfer         kirim / terima / batal transfer
src/app/(app)/penjualan        riwayat, struk, pembatalan (owner)
src/app/(app)/laporan          laba per produk & per cabang (owner)
src/app/(app)/karyawan         kelola akun (owner, via service role)
src/lib/auth.ts                Data Access Layer: sesi, profil, peran, cabang
src/proxy.ts                   refresh sesi & redirect tamu ke /login
public/sw.js                   service worker PWA
supabase/migrations            skema, RLS, fungsi
```

## Belum termasuk (usulan tahap 2)
Beban operasional & laba bersih, pembelian/hutang supplier, retur, pelanggan & piutang grosir, mode offline penuh
(antrian transaksi), cetak langsung ke printer Bluetooth, multi-gudang.
