# StreetVibe — Aplikasi E-Commerce Pakaian Preloved

Aplikasi mobile e-commerce berbasis Android (Kotlin & Jetpack Compose dengan arsitektur MVVM) untuk jual beli pakaian *preloved* (*Pants, Shirts, T-Shirts, Hats, Jackets*) yang terintegrasi dengan RESTful API Node.js, Express, dan PostgreSQL (`streetvibe_db`).

- **Nama / NIM:** Deva Aditya Sayputra (`20240140162`)
- **Repositori API:** https://github.com/Deva658/0162_API_StreetVibe.git
- **Repositori Mobile:** https://github.com/Deva658/0162_StreetVibe.git

---

## 1. Status Fitur Proyek (Backend REST API)

| Kategori | Fitur & Spesifikasi | Status |
| :--- | :--- | :---: |
| **Authentication** | Register (Validasi Email & Min. 8 Karakter), Login, JWT Access & Refresh Token, Logout | Selesai |
| **Authorization** | Middleware JWT & Hak Akses Role (`Buyer` & `Seller` + Aktivasi Mode Penjual) | Selesai |
| **Database & API** | PostgreSQL (`streetvibe_db` - 6 Entitas Selaras SRS) & REST API Express | Selesai |
| **Manajemen Kategori** | CRUD 7 Kategori Preloved Resmi SRS (`Celana` s.d. `Tas & Aksesoris`) | Selesai |
| **Katalog Produk** | CRUDS Produk Preloved (`brand`, `status` Stok Tunggal), Multi-Filter & Upload Foto | Selesai |
| **Transaksi & E-Receipt** | Checkout Kurir & Alamat, Penguncian `Terjual`, Nomor Resi, Konfirmasi Selesai & E-Receipt | Selesai |
| **File Storage** | Penyediaan Data E-Receipt (`kode_struk`) untuk File Lokal Mobile | Selesai |

---

## 2. Progress Mingguan (Weekly Progress)

### 📅 Minggu 1 (4 Desember 2026 - 11 Desember 2026)
- **Setup Database & Server REST API** ( 04cbe49 , 034526d ): Pembuatan skema 6 tabel PostgreSQL (`streetvibe_db`), *seeding* kategori pakaian, dan konfigurasi server Express (`config/db.js`, `index.js`).
- **Sistem Autentikasi Dasar** ( c6450c5 , cafad64 ): Pembuatan middleware verifikasi JWT (`authMiddleware.js`) serta endpoint `register`, `login`, dan `profile` (`authController.js`, `authRoutes.js`).
- **Katalog Kategori & Manajemen Produk** ( eced251 ): Pembuatan endpoint daftar kategori, pencarian dan filter katalog produk, serta tambah produk seller (`productController.js`, `productRoutes.js`).
- **Dokumentasi Awal Proyek** ( 525ee50 ): Penambahan tabel status fitur dan log progress mingguan di `README.md`.

### 📅 Minggu 2 (12 Desember 2026 - 18 Desember 2026)
- **Konfigurasi Database & Refresh Token** ( a4ee46a , 738280c ): Penambahan kolom `refresh_token` pada tabel `users` (`database.sql`) serta konfigurasi `JWT_REFRESH_SECRET` pada environment server.
- **Refresh Token, Update Profil & Logout** ( fa8ec76 , 23c9ecf ): Implementasi endpoint pembaruan token (`POST /api/auth/refresh`), pembaruan profil pengguna (`PUT /api/auth/profile`), dan `logout` (`POST /api/auth/logout`) pada `authController.js` dan `authRoutes.js`.
- **Kelengkapan CRUDS Produk** ( b75592d , 18dd02f ): Penambahan endpoint detail produk (`GET /api/products/:id`), ubah produk (`PUT /api/products/:id`), dan hapus produk (`DELETE /api/products/:id`) beserta kontrol akses kepemilikan *seller* (`productController.js`, `productRoutes.js`).
- **Checkout Transaksi, Stok & E-Receipt** ( 53b7e16 , b006d64 , 55ec856 , af2072a , 6cee04b , ec62dc7 ): Implementasi transaksi atomik `createTransaction` dengan validasi metode pembayaran dan item, pengurangan stok otomatis, serta penerbitan kode struk digital (*E-Receipt*).
- **Riwayat & Detail Transaksi Berbasis Role** ( a2345dd , fd5a587 , f6db1ea , c7f2416 , 1adccd9 , eb7069c ): Implementasi `getTransactions` dengan filter status opsional serta `getTransactionById` lengkap dengan validasi akses dan rincian item untuk *buyer* maupun *seller*.
- **Manajemen Status Pesanan & Routing Transaksi** ( cad8c01 , a96200b , ead1b25 , 8f97821 , 8d7bd84 , 121a9bb , 429ca6d , e9a5d67 ): Implementasi `updateTransactionStatus` oleh *seller* termasuk pengembalian stok otomatis saat pesanan dibatalkan, serta pendaftaran rute `/api/transactions` ke server Express (`transactionController.js`, `transactionRoutes.js`, `index.js`).
- **Penyelarasan Skema Database & 7 Kategori SRS** ( 6b7ff2a ): Pembaruan `database.sql` dengan penambahan kolom `deskripsi` kategori, `brand` dan `status` produk (`Tersedia`/`Terjual`), kolom `alamat_pengiriman`, `kurir`, `nomor_resi` transaksi, serta *seeding* 7 kategori resmi sesuai SRS.
- **Middleware Upload Foto & Penyajian Berkas Statis** ( 6afb680 , 3e18669 , 8b5d5b0 , bbec2c2 ): Pemasangan `multer` untuk unggah foto produk maksimal 2 MB (`middleware/uploadMiddleware.js`), konfigurasi folder statis `/uploads` di `index.js`, dan pengecualian direktori unggahan pada `.gitignore`.
- **Penyelarasan Modul Auth, CRUD Kategori, Multi-Filter & Transaksi SRS** ( 5e23556 , b2ae9e8 , 8464b25 , e9920cf ): Penambahan validasi format email dan password minimal 8 karakter serta aktivasi mode penjual pada `authController.js`; CRUD master kategori, multi-filter produk, dan dukungan upload gambar pada `productController.js` & `productRoutes.js`; serta validasi `alamat_pengiriman`, `kurir`, input `nomor_resi` oleh penjual, dan konfirmasi pesanan `Selesai` oleh pembeli pada `transactionController.js`.