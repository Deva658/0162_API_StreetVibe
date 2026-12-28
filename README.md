# StreetVibe — Aplikasi E-Commerce Pakaian Preloved

Aplikasi mobile e-commerce berbasis Android (Kotlin & Jetpack Compose dengan arsitektur MVVM) untuk jual beli pakaian *preloved* (`Celana`, `Baju/Kemeja`, `Kaos`, `Topi`, `Jaket & Outerwear`, `Sepatu`, `Tas & Aksesoris`) yang terintegrasi dengan RESTful API Node.js, Express (`v5.3.0`), dan PostgreSQL (`streetvibe_db`).

- **Nama / NIM:** Deva Aditya Sayputra (`20240140162`)
- **Repositori API:** https://github.com/Deva658/0162_API_StreetVibe.git
- **Repositori Mobile:** https://github.com/Deva658/0162_StreetVibe.git

---

## 1. Status Fitur Proyek (Backend REST API)

| Kategori | Fitur & Spesifikasi | Status |
| :--- | :--- | :---: |
| **Authentication** | Register (Validasi Nama Lengkap, Email & Password Min. 8 Karakter), Login, JWT Access (1 jam) & Refresh Token (7 hari), Logout, Hapus Akun | Selesai |
| **Authorization** | Middleware JWT (`401`/`403` spesifik) & Hak Akses Role (`Buyer` & `Seller` + Aktivasi Mode Penjual dengan Rotasi Token) | Selesai |
| **Database & API** | PostgreSQL (`streetvibe_db` — 4 Entitas Selaras SRS: `users`, `categories`, `products`, `orders`) & REST API Express | Selesai |
| **Manajemen Kategori** | CRUDS 7 Kategori Preloved Resmi SRS (`Celana` s.d. `Tas & Aksesoris`) | Selesai |
| **Katalog Produk** | CRUDS Produk Preloved (`brand`, `condition_grade`, `status` Stok Tunggal), Validasi Harga Bulat, Multi-Filter, Upload Foto & Kunci Edit/Hapus `Terjual` | Selesai |
| **Transaksi & E-Receipt** | Checkout Atomik (`FOR UPDATE`), Penguncian `Terjual`, Validasi Format Nomor Resi, Transisi Status Berbasis Role, Pencarian Riwayat, Hapus Pesanan `Dibatalkan` & E-Receipt (`SV-YYYYMMDD-{id}`) | Selesai |
| **Pencarian Penjual** | Pencarian akun ber-role `Seller` (`GET /api/auth/sellers`) | Selesai |
| **File Storage & Error Handling** | Unggah Foto Produk via Multer (maks. 2 MB, JPG/JPEG/PNG/WEBP), Pembersihan Berkas Lama Otomatis, Penyajian `/uploads`, Error Handler Global & Pengecekan Wajib `JWT_SECRET` | Selesai |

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
- **Dokumentasi Penyelarasan SRS** ( d50d7a0 ): Pembaruan catatan seluruh commit penyelarasan SRS pada `README.md`.

### 📅 Minggu 3 (25 Desember 2026 - 30 Desember 2026)
- **Refactoring Skema Database ke 4 Entitas SRS** ( 92df39c ): Menghapus tabel lama yang tidak terpakai (`e_receipts`, `transaction_details`, `transactions`) dan memperbarui `database.sql` ke skema akhir 4 tabel selaras SRS (`users`, `categories`, `products`, `orders`) lengkap dengan constraint `CHECK`, `id_product UNIQUE` pada `orders`, dan *seeding* 7 kategori resmi.
- **Validasi Environment & Error Handling Multer** ( 370a8da ): Menambahkan pengecekan wajib variabel `JWT_SECRET` saat server startup serta *error handler* global di `index.js` untuk kesalahan unggahan Multer (`LIMIT_FILE_SIZE` maks. 2 MB, `LIMIT_UNEXPECTED_FILE`, dan validasi format gambar).
- **Validasi Nama Lengkap & Penyempurnaan Auth SRS** ( f281637 ): Mengimplementasikan validasi nama lengkap (minimal 3 karakter, tanpa angka/simbol), penyesuaian query ke kolom SRS (`no_telp`, role `Buyer`/`Seller`), serta penyempurnaan logika `register` dan `updateProfile` beserta rotasi token saat berganti role (`controllers/authController.js`).
- **Penguatan Validasi Produk & Pencarian Kategori** ( bf8f9e9 ): Menambahkan parameter `?search=` pada daftar kategori, validasi ID integer positif, validasi harga bilangan bulat (termasuk format pemisah titik ribuan), penguncian edit/hapus produk berstatus `Terjual`, pembersihan otomatis file gambar lama/gagal validasi, dan penyesuaian query ke kolom SRS (`controllers/productController.js`).
- **Penyempurnaan Transaksi, Locking & Validasi Resi** ( a1ddde3 ): Menyesuaikan modul transaksi ke tabel tunggal `orders` (mengganti pesanan lama berstatus `Dibatalkan` untuk produk yang sama), menambahkan penguncian baris `FOR UPDATE`, validasi transisi status berbasis role (`SELLER_TRANSITIONS` & aturan *buyer*), validasi format `nomor_resi` (6–30 karakter alfanumerik/tanda hubung), pencarian riwayat (`?search=`), serta pembentukan `kode_struk` E-Receipt (`SV-YYYYMMDD-{id_order}`) (`controllers/transactionController.js`).
- **Penyempurnaan Verifikasi JWT & Pesan Error** ( 770cfe0 ): Memperjelas pemisahan status dan pesan kesalahan verifikasi token antara token kosong (`401`), token kedaluwarsa (`TokenExpiredError`, `401`), dan token tidak valid (`403`) pada `middleware/authMiddleware.js`.
- **Pencarian Penjual & Hapus Akun** ( b712edb ): Menambahkan endpoint `GET /api/auth/sellers` untuk pencarian penjual dan `DELETE /api/auth/profile` untuk penghapusan akun secara atomik dengan validasi penolakan jika masih memiliki transaksi non-`Dibatalkan` (`controllers/authController.js`, `routes/authRoutes.js`).
- **Penghapusan Riwayat Transaksi Dibatalkan** ( 3fb5c77 ): Menambahkan endpoint `DELETE /api/transactions/:id` sehingga pembeli atau penjual terkait dapat menghapus pesanan yang sudah berstatus `Dibatalkan` (`controllers/transactionController.js`, `routes/transactionRoutes.js`).

---

## 3. Skema Database (`database.sql`)

Menggunakan PostgreSQL dengan **4 tabel utama** sesuai SRS:

- **`users`**: `id_user`, `nama`, `email` (`UNIQUE`), `password`, `no_telp`, `role` (`Buyer` / `Seller`), `alamat`, `refresh_token`.
- **`categories`**: `id_category`, `category_name` (`UNIQUE`), `deskripsi` (7 data awal: `Celana`, `Baju/Kemeja`, `Kaos`, `Topi`, `Jaket & Outerwear`, `Sepatu`, `Tas & Aksesoris`).
- **`products`**: `id_product`, `id_seller` (FK → `users`), `id_category` (FK → `categories`), `product_name`, `brand`, `size`, `condition_grade` (`Like New` / `Very Good` / `Good` / `Fair`), `price` (`NUMERIC(12,2)`), `description`, `image_url`, `status` (`Tersedia` / `Terjual`).
- **`orders`**: `id_order`, `id_buyer` (FK → `users`), `id_product` (`UNIQUE` FK → `products`), `shipping_address`, `courier`, `payment_method`, `tracking_number`, `total_amount` (`NUMERIC(12,2)`), `order_status` (`Menunggu Pembayaran` / `Diproses Penjual` / `Dikirim` / `Selesai` / `Dibatalkan`), `order_date`.

---

## 4. Daftar Endpoint REST API

### Auth (`/api/auth`)
| Method | Endpoint | Auth | Keterangan |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/register` | Publik | Registrasi akun baru (`nama`, `email`, `password`, `no_hp`, `alamat`, opsional `role`) |
| `POST` | `/api/auth/login` | Publik | Login dan mendapatkan `accessToken` + `refreshToken` |
| `POST` | `/api/auth/refresh` | Publik | Memperbarui `accessToken` menggunakan `refreshToken` |
| `GET` | `/api/auth/profile` | JWT | Mengambil profil pengguna yang sedang login |
| `PUT` | `/api/auth/profile` | JWT | Memperbarui profil dan/atau role pengguna (mengembalikan token baru jika role berubah) |
| `POST` | `/api/auth/logout` | JWT | Mencabut `refresh_token` pengguna |
| `GET` | `/api/auth/sellers` | JWT | Mencari akun `Seller` (query `?search=`, maks. 20 hasil) |
| `DELETE` | `/api/auth/profile` | JWT | Menghapus akun (ditolak jika masih ada transaksi non-`Dibatalkan`) |

### Kategori & Produk (`/api/products`)
| Method | Endpoint | Auth | Keterangan |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/products/categories` | Publik | Daftar & pencarian kategori (`?search=`) |
| `POST` | `/api/products/categories` | JWT (Seller) | Menambahkan kategori baru |
| `PUT` | `/api/products/categories/:id` | JWT (Seller) | Mengubah kategori |
| `DELETE` | `/api/products/categories/:id` | JWT (Seller) | Menghapus kategori (ditolak jika masih dipakai produk) |
| `GET` | `/api/products` | Publik | Daftar produk dengan multi-filter (`kategori`, `search`, `ukuran`, `kondisi`, `min_harga`, `max_harga`, `status`, `id_seller`) |
| `GET` | `/api/products/:id` | Publik | Detail satu produk |
| `POST` | `/api/products` | JWT (Seller) | Tambah produk (`multipart/form-data` field `gambar` atau `gambar_url`) |
| `PUT` | `/api/products/:id` | JWT (Seller) | Edit produk milik sendiri (terkunci bila `Terjual`) |
| `DELETE` | `/api/products/:id` | JWT (Seller) | Hapus produk milik sendiri (terkunci bila `Terjual`) |

### Transaksi (`/api/transactions`)
| Method | Endpoint | Auth | Keterangan |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/transactions` | JWT | Checkout satu produk preloved dan penerbitan data E-Receipt |
| `GET` | `/api/transactions` | JWT | Riwayat transaksi buyer/seller (`?status=`, `?search=`) |
| `GET` | `/api/transactions/:id` | JWT | Detail transaksi, item, dan E-Receipt (khusus pihak terkait) |
| `PUT` | `/api/transactions/:id/status` | JWT | Ubah status transaksi & input `nomor_resi` sesuai aturan role |
| `DELETE` | `/api/transactions/:id` | JWT | Hapus pesanan milik sendiri yang berstatus `Dibatalkan` |

---

## 5. Cara Menjalankan Server

1. Pasang dependensi:
   ```bash
   npm install
   ```
2. Buat database PostgreSQL lalu jalankan `database.sql` untuk membuat tabel dan *seed* 7 kategori awal.
3. Salin `.env.example` menjadi `.env`, lalu sesuaikan nilai koneksi database serta secret JWT:
   ```env
   PORT=3000
   DB_HOST=localhost
   DB_PORT=5432
   DB_USER=postgres
   DB_PASSWORD=password_postgres_kamu
   DB_NAME=nama_database_kamu
   JWT_SECRET=streetvibe_secret_key_2026
   JWT_REFRESH_SECRET=streetvibe_refresh_secret_2026
   ```
4. Jalankan server:
   ```bash
   node index.js
   ```
   atau untuk *development* dengan *auto-reload*:
   ```bash
   npx nodemon index.js
   ```
   Server berjalan di `http://localhost:3000` (berkas gambar produk disajikan pada `/uploads`).
