# StreetVibe — Aplikasi E-Commerce Pakaian Preloved

Aplikasi mobile e-commerce berbasis Android (Kotlin & Jetpack Compose dengan arsitektur MVVM) untuk jual beli pakaian *preloved* (*Pants, Shirts, T-Shirts, Hats, Jackets*) yang terintegrasi dengan RESTful API Node.js, Express, dan PostgreSQL (`streetvibe_db`).

* **Nama / NIM:** Deva Aditya Sayputra (`20240140162`)
* **Repositori API:** https://github.com/Deva658/0162_API_StreetVibe.git
* **Repositori Mobile:** https://github.com/Deva658/0162_StreetVibe.git

---

## 1. Status Fitur Proyek

| Kategori | Fitur & Spesifikasi | Status |
| :--- | :--- | :---: |
| **Authentication** | Register, Login, Access Token (JWT) & Refresh Token | Dalam Proses |
| **Authorization** | Role-based UI (`Buyer` & `Seller`) | Belum Mulai |
| **Database & API** | PostgreSQL (`streetvibe_db` - 6 Entitas) & REST API Express | Dalam Proses |
| **Katalog Produk** | CRUDS Produk Preloved & Filter 5 Kategori | Dalam Proses |
| **Transaksi & E-Receipt** | Checkout Buyer, Manajemen Pesanan Seller & E-Receipt | Belum Mulai |
| **File Storage** | Simpan & Baca File Lokal (E-Receipt / Sesi) | Belum Mulai |

---

## 2. Progress Mingguan (Weekly Progress)

### 📅 Minggu 1 (4 Desember 2026 - 11 Desember 2026)
* **Setup Database & Server REST API** ( 04cbe49 , 034526d ): Pembuatan skema 6 tabel PostgreSQL (`streetvibe_db`), *seeding* 5 kategori pakaian, dan konfigurasi server Express (`config/db.js`, `index.js`).
* **Sistem Autentikasi Dasar** ( c6450c5 , cafad64 ): Pembuatan middleware verifikasi JWT (`authMiddleware.js`) serta endpoint `register`, `login`, dan `profile` (`authController.js`, `authRoutes.js`).
* **Katalog Kategori & Manajemen Produk** ( eced251 ): Pembuatan endpoint daftar kategori, pencarian dan filter katalog produk, serta tambah produk seller (`productController.js`, `productRoutes.js`).