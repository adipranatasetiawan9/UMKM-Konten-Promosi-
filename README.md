# UMKM Promo

Sistem informasi pemasaran produk UMKM berbasis website dengan fitur rekomendasi konten promosi. Dibuat sebagai aplikasi blueprint e-commerce untuk mata kuliah Web Programming Lanjut.

- Situs: https://adipranatasetiawan9.github.io/UMKM-Konten-Promosi-/
- Penulis: Raden Adi Pranata Setiawan, Teknik Informatika, Universitas Islam Madura

## Fitur

**Pengunjung**
- Katalog produk UMKM khas Madura dengan foto, harga, dan stok
- Pencarian, filter kategori, pengurutan harga, dan halaman bernomor
- Detail produk dengan rating dan ulasan pembeli
- Rekomendasi konten promosi (ide, caption, hashtag) dari template berbasis aturan

**Pembeli**
- Daftar, masuk, lupa password, ubah nama dan foto profil
- Keranjang dengan jumlah beli dan kode voucher diskon
- Checkout dengan alamat, nomor HP, kurir, dan metode pembayaran
- Pembayaran QRIS dengan unggah bukti bayar, lalu pantau status dan nomor resi
- Chat dengan penjual, ulasan produk, pengajuan retur, dan notifikasi status

**Pemilik toko (admin)**
- Kelola produk (tambah, ubah, sembunyikan), stok, kategori, dan voucher
- Pesanan masuk dengan cari, filter, bukti bayar, perubahan status, dan nomor resi
- Keputusan retur, chat dengan pembeli, dan dashboard ringkasan
- Laporan penjualan per periode dengan ekspor CSV

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Tampilan | HTML, Bootstrap 5.3, dan sedikit CSS tema |
| Logika | JavaScript (modul ES) |
| Database dan login | Firebase Firestore dan Firebase Authentication (paket gratis) |
| Hosting | GitHub Pages |
| Alat kerja | Termux, Acode, dan Chrome di HP Android |

## Struktur Folder

```
index.html             satu halaman berisi semua tampilan
css/style.css          tema warna dan penyesuaian kecil di atas Bootstrap
assets/products/       foto produk
assets/payment/        gambar QRIS
js/products.js         data 30 produk bawaan
js/app.js              navigasi, katalog, modal produk, rekomendasi konten
js/firebase-config.js  konfigurasi Firebase
js/auth.js             daftar, masuk, keluar
js/forgot.js           reset password lewat email
js/catalog.js          gabungan produk bawaan dan data Firestore, kategori
js/cart.js             keranjang, voucher, checkout
js/orders.js           stok real-time, pesanan pembeli, bukti bayar, retur
js/admin.js            kelola produk, stok, kategori
js/admin-orders.js     pesanan masuk, dashboard, filter, resi, retur
js/voucher.js          kelola voucher
js/laporan.js          arsip penjualan, laporan, ekspor CSV
js/notifikasi.js       notifikasi status pesanan
js/chat.js             chat pembeli dan penjual
js/profile.js          foto profil dan nama
js/reviews.js          ulasan dan rating
docs/RANCANGAN.md      dokumen rancangan sistem dan diagram
```

## Menjalankan

```
git clone https://github.com/adipranatasetiawan9/UMKM-Konten-Promosi-.git
cd UMKM-Konten-Promosi-
python -m http.server 8000
```

Buka `http://localhost:8000`. Pakai `localhost`, bukan `127.0.0.1`, supaya login Firebase berfungsi. Data memakai proyek Firebase milik pengembang. Untuk memakai proyek sendiri, ganti isi `js/firebase-config.js` lalu publish Firestore Rules.

## Dokumen Rancangan

Diagram konteks, arsitektur berlapis, struktur data, alur checkout, dan status pesanan ada di [docs/RANCANGAN.md](docs/RANCANGAN.md).

## Pengujian

- Black Box Testing: 31 skenario untuk pembeli dan admin
- UAT: kuesioner 10 responden, skor 72,15 persen (kategori Layak), hasil sementara dari responden teman dan keluarga

## Keterbatasan

- Tanpa payment gateway: QRIS DANA asli, konfirmasi dilakukan admin secara manual
- Tanpa integrasi kurir: nomor resi diisi admin secara manual
- Rekomendasi konten berbasis template, bukan AI
- Validasi voucher dan keamanan stok dijaga di browser dan aturan Firestore, belum di server (butuh Cloud Functions berbayar)
- Pengarsipan laporan dan pembersihan pesanan lama berjalan di browser admin

## Proses Pengembangan

Aplikasi dikerjakan bertahap dari HP Android tanpa laptop. Penulisan kode dibantu asisten AI (ChatGPT dan Claude). Penentuan fitur, pengujian, perbaikan kesalahan, dan pengelolaan repositori dilakukan oleh pengembang. Riwayat commit menunjukkan tahapan pengerjaannya.
