# Dokumen Rancangan UMKM Promo

Dokumen ini menjelaskan siapa penggunanya, batas sistem, susunan lapisan aplikasi, penyimpanan data, dan alur utama. Semua diagram memakai Mermaid sehingga tampil langsung di GitHub.

## 1. Aktor

| Aktor | Peran |
|---|---|
| Pengunjung | Melihat katalog tanpa login |
| Pembeli | Pengguna terdaftar yang memesan produk |
| Admin | Pemilik toko yang mengelola produk dan pesanan |

## 2. Diagram Konteks

```mermaid
flowchart LR
    P["Pengunjung"]
    B["Pembeli"]
    A["Admin (Pemilik Toko)"]
    S(("Sistem UMKM Promo"))
    P -->|"cari dan lihat produk, minta ide konten"| S
    S -->|"katalog, detail, ulasan, ide konten"| P
    B -->|"daftar, masuk, keranjang, checkout, bukti bayar, chat, ulasan, retur"| S
    S -->|"status pesanan, resi, notifikasi, balasan chat"| B
    A -->|"kelola produk, stok, kategori, voucher, status pesanan, keputusan retur"| S
    S -->|"pesanan masuk, dashboard, laporan penjualan"| A
```

## 3. Daftar Use Case

| Aktor | Use case |
|---|---|
| Pengunjung | Melihat katalog, mencari, memfilter, dan mengurutkan produk |
| Pengunjung | Melihat detail produk, rating, dan ulasan |
| Pengunjung | Membuat ide konten promosi (ide, caption, hashtag) |
| Pembeli | Daftar, masuk, keluar, lupa password |
| Pembeli | Mengubah nama dan foto profil |
| Pembeli | Mengisi keranjang dan memakai kode voucher |
| Pembeli | Checkout dengan alamat, kurir, dan metode pembayaran |
| Pembeli | Membayar lewat QRIS dan mengunggah bukti bayar |
| Pembeli | Memantau status pesanan dan nomor resi |
| Pembeli | Membatalkan pesanan, memberi ulasan, mengajukan retur |
| Pembeli | Chat dengan penjual dan menerima notifikasi |
| Admin | Menambah, mengubah, dan menyembunyikan produk |
| Admin | Mengatur stok, kategori, dan voucher |
| Admin | Memproses pesanan: cek bukti bayar, ubah status, isi resi |
| Admin | Memutuskan pengajuan retur |
| Admin | Chat dengan pembeli |
| Admin | Melihat dashboard, laporan penjualan, dan mengunduh CSV |

## 4. Arsitektur Berlapis

```mermaid
flowchart TB
    subgraph L1["Lapisan Presentasi (browser)"]
        H["index.html dan Bootstrap 5"]
        C["css/style.css (tema)"]
    end
    subgraph L2["Lapisan Logika Aplikasi (JavaScript)"]
        K["app.js dan catalog.js (katalog)"]
        T["cart.js dan orders.js (transaksi pesanan)"]
        D["admin.js, admin-orders.js, voucher.js, laporan.js (sisi admin)"]
        N["auth.js, chat.js, notifikasi.js, reviews.js, profile.js"]
    end
    subgraph L3["Lapisan Data dan Layanan (Firebase)"]
        AU["Firebase Authentication"]
        FS["Cloud Firestore (database)"]
        RU["Firestore Rules (hak akses)"]
    end
    subgraph L4["Hosting"]
        GP["GitHub Pages"]
    end
    H --> K
    H --> T
    H --> D
    H --> N
    K --> FS
    T --> FS
    D --> FS
    N --> FS
    N --> AU
    FS --- RU
    GP -. "menyajikan berkas statis" .-> H
```

- **Presentasi:** tampilan memakai komponen Bootstrap (navbar, grid, card, modal, carousel, accordion, pagination, toast).
- **Logika aplikasi:** modul JavaScript memisahkan tugas. Katalog, transaksi pesanan, sisi admin, dan layanan pendukung masing-masing punya berkas sendiri.
- **Data dan layanan:** Firebase berperan sebagai backend siap pakai (Backend as a Service). Authentication mengurus akun, Firestore menyimpan data, dan Rules menjaga siapa boleh membaca dan menulis. Tidak ada server buatan sendiri.
- **Hosting:** GitHub Pages menyajikan berkas statis secara gratis.

## 5. Struktur Data

### 5.1 Diagram (konseptual, database NoSQL)

```mermaid
erDiagram
    PENGGUNA ||--o{ ORDERS : membuat
    ORDERS ||--o| PROOFS : memiliki
    ORDERS ||--o{ REVIEWS : mendapat
    ORDERS ||--o| SALES : diarsipkan
    PRODUCTS ||--|| STOCK : memiliki
    CATEGORIES ||--o{ PRODUCTS : mengelompokkan
    VOUCHERS ||--o{ ORDERS : dipakai
    PENGGUNA ||--o| CHATS : memiliki
    CHATS ||--o{ MESSAGES : berisi
    PENGGUNA ||--o| PROFILES : memiliki

    PENGGUNA {
        string uid PK
        string email
        string displayName
    }
    ORDERS {
        string id PK
        string userId FK
        array items
        number subtotal
        number diskon
        string voucherKode FK
        number totalPrice
        string status
        string courier
        string trackingNumber
        map retur
    }
    PRODUCTS {
        number id PK
        string name
        string category FK
        number price
        string description
        string image
        boolean hidden
    }
    STOCK {
        string productId PK
        number quantity
    }
    CATEGORIES {
        string id PK
        string nama
        number urutan
    }
    VOUCHERS {
        string kode PK
        string jenis
        number nilai
        number minimal
        number kuota
        number terpakai
        boolean aktif
    }
    PROOFS {
        string orderId PK
        string userId FK
        string dataUrl
    }
    REVIEWS {
        string id PK
        string orderId FK
        number productId FK
        string userId FK
        number rating
        string comment
    }
    SALES {
        string orderId PK
        number tanggal
        number subtotal
        number diskon
        number total
        string retur
    }
    CHATS {
        string uid PK
        string buyerEmail
        string lastMessageText
    }
    MESSAGES {
        string id PK
        string senderId
        string senderRole
        string text
        number createdAt
    }
    PROFILES {
        string id PK
        string photoDataUrl
    }
```

Barang dalam pesanan disimpan sebagai larik `items` di dalam dokumen pesanan, bukan tabel terpisah, karena Firestore berbasis dokumen.

### 5.2 Koleksi dan hak akses

| Koleksi | Isi | Baca | Tulis |
|---|---|---|---|
| orders | Pesanan, alamat, status, retur | Pemilik pesanan dan admin | Pembeli: bayar, batal, ajukan retur. Admin: status, resi, keputusan retur |
| sales | Arsip penjualan untuk laporan | Admin | Admin |
| stock | Jumlah stok per produk | Semua | Admin. Pembeli hanya mengubah jumlah lewat checkout atau pembatalan |
| products | Perubahan dan tambahan produk | Semua | Admin |
| categories | Daftar kategori | Semua | Admin |
| vouchers | Kode diskon | Ambil satu dokumen: pengguna login. Daftar: admin | Admin. Pembeli hanya menambah pemakaian satu kali |
| proofs | Bukti bayar | Pemilik pesanan dan admin | Pemilik pesanan |
| chats, messages | Percakapan | Pembeli yang bersangkutan dan admin | Keduanya |
| profiles | Foto profil | Semua | Pemilik akun (admin lewat dokumen toko) |
| reviews | Ulasan | Semua | Pembeli atas nama sendiri, tidak dapat diubah |

## 6. Alur Checkout

```mermaid
sequenceDiagram
    actor B as Pembeli
    participant UI as Halaman Keranjang
    participant FS as Firestore
    actor A as Admin
    B->>UI: Isi alamat, pilih kurir dan metode bayar
    B->>UI: Tekan Buat Pesanan
    UI->>FS: Transaksi: baca stok dan voucher
    alt stok atau voucher tidak memenuhi
        FS-->>UI: Transaksi ditolak
        UI-->>B: Tampilkan alasan
    else semua memenuhi
        UI->>FS: Kurangi stok, tambah pemakaian voucher, simpan pesanan
        FS-->>UI: Berhasil
        UI-->>B: Tampilkan halaman Pesanan dan QRIS
    end
    B->>FS: Unggah bukti bayar
    FS-->>A: Notifikasi pesanan perlu dicek
    A->>FS: Ubah status sampai Dikirim dan isi resi
    FS-->>B: Status berubah langsung
```

Pembacaan stok, pengurangan stok, dan penyimpanan pesanan dilakukan dalam satu transaksi Firestore, sehingga stok tidak bisa menjadi minus walau dua pembeli memesan bersamaan.

## 7. Status Pesanan

```mermaid
stateDiagram-v2
    [*] --> menunggu_pembayaran
    menunggu_pembayaran --> menunggu_konfirmasi: unggah bukti bayar
    menunggu_pembayaran --> dibatalkan: dibatalkan
    menunggu_konfirmasi --> diproses: admin konfirmasi
    menunggu_konfirmasi --> dibatalkan: dibatalkan
    diproses --> dikemas
    diproses --> dibatalkan: dibatalkan admin
    dikemas --> dikirim: isi nomor resi
    dikemas --> dibatalkan: dibatalkan admin
    dikirim --> selesai
    dikirim --> dibatalkan: dibatalkan admin
    selesai --> [*]
    dibatalkan --> [*]
```

Pembeli hanya dapat membatalkan sebelum pesanan diproses. Setelah berstatus Selesai, pembeli dapat mengajukan retur maksimal 3 hari, dan admin menyetujui atau menolaknya.

## 8. Keamanan

- Akun dan password diurus Firebase Authentication. Password tidak pernah disimpan di kode aplikasi.
- Admin dikenali dari email pada Firestore Rules, bukan hanya dari tampilan.
- Pembeli hanya dapat membaca dan mengubah pesanannya sendiri, dan hanya pada field yang diizinkan.
- Kode voucher tidak dapat didaftar oleh pembeli, hanya diambil satu per satu.
- Teks dari pengguna diamankan sebelum ditampilkan (mencegah penyisipan skrip). Ekspor CSV juga diamankan dari rumus spreadsheet.
- Konfigurasi Firebase pada kode web adalah identitas proyek, bukan rahasia. Penjaga datanya adalah Firestore Rules.

## 9. Pengujian

- **Black Box Testing:** 31 skenario untuk pembeli dan admin. Hasil: ___ dari 31 skenario valid.
- **UAT:** 13 pernyataan skala 1 sampai 5, 10 responden. Skor 469 dari 650 atau 72,15 persen (kategori Layak, sementara). Skor terendah ada pada fitur chat (rata-rata 2,1).

## 10. Keterbatasan dan Rencana Lanjutan

| Keterbatasan | Rencana |
|---|---|
| Tanpa payment gateway, konfirmasi bayar manual | Integrasi payment gateway dengan server |
| Nomor resi diisi manual | Integrasi API kurir |
| Validasi voucher dan stok masih di browser dan Rules | Pindah ke Cloud Functions |
| Kuota voucher tidak kembali saat pesanan dibatalkan, satu akun bisa memakai berkali-kali | Pembatasan per akun dan pengembalian kuota |
| Pengarsipan laporan berjalan di browser admin | Pengarsipan terjadwal di server |
| Rekomendasi konten berbasis template | Model AI untuk rekomendasi |
