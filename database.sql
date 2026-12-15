CREATE TABLE IF NOT EXISTS users (
  id_user SERIAL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  email VARCHAR(120) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  no_hp VARCHAR(20),
  alamat TEXT,
  role VARCHAR(20) NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'seller')),
  refresh_token TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id_kategori SERIAL PRIMARY KEY,
  nama_kategori VARCHAR(50) UNIQUE NOT NULL,
  deskripsi VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS products (
  id_produk SERIAL PRIMARY KEY,
  id_seller INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  id_kategori INTEGER NOT NULL REFERENCES categories(id_kategori) ON DELETE RESTRICT,
  nama_produk VARCHAR(150) NOT NULL,
  brand VARCHAR(80) NOT NULL DEFAULT 'Unbranded',
  deskripsi TEXT,
  ukuran VARCHAR(20) NOT NULL,
  kondisi VARCHAR(30) NOT NULL CHECK (kondisi IN ('Like New', 'Very Good', 'Good', 'Fair')),
  harga NUMERIC(12, 2) NOT NULL CHECK (harga >= 0),
  stok INTEGER NOT NULL DEFAULT 1 CHECK (stok >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'Tersedia' CHECK (status IN ('Tersedia', 'Terjual')),
  gambar_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
  id_transaksi SERIAL PRIMARY KEY,
  id_buyer INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  tanggal_transaksi TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  total_harga NUMERIC(12, 2) NOT NULL CHECK (total_harga >= 0),
  metode_pembayaran VARCHAR(50) NOT NULL,
  alamat_pengiriman TEXT,
  kurir VARCHAR(50),
  nomor_resi VARCHAR(60),
  status_transaksi VARCHAR(30) NOT NULL DEFAULT 'Menunggu Pembayaran'
    CHECK (status_transaksi IN ('Menunggu Pembayaran', 'Diproses Penjual', 'Dikirim', 'Selesai', 'Dibatalkan'))
);

CREATE TABLE IF NOT EXISTS transaction_details (
  id_detail SERIAL PRIMARY KEY,
  id_transaksi INTEGER NOT NULL REFERENCES transactions(id_transaksi) ON DELETE CASCADE,
  id_produk INTEGER NOT NULL REFERENCES products(id_produk) ON DELETE RESTRICT,
  jumlah INTEGER NOT NULL DEFAULT 1 CHECK (jumlah > 0),
  subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0)
);

CREATE TABLE IF NOT EXISTS e_receipts (
  id_receipt SERIAL PRIMARY KEY,
  id_transaksi INTEGER UNIQUE NOT NULL REFERENCES transactions(id_transaksi) ON DELETE CASCADE,
  kode_struk VARCHAR(60) UNIQUE NOT NULL,
  waktu_cetak TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO categories (id_kategori, nama_kategori, deskripsi) VALUES
  (1, 'Celana', 'Celana panjang, jeans, cargo, chino, dan celana pendek preloved'),
  (2, 'Baju/Kemeja', 'Kemeja flanel, kemeja kasual, polo, dan atasan berkerah'),
  (3, 'Kaos', 'Kaos grafis streetwear, vintage tee, dan kaos polos harian'),
  (4, 'Topi', 'Snapback, dad hat, beanie, dan bucket hat streetwear'),
  (5, 'Jaket & Outerwear', 'Jaket varsity, hoodie, crewneck, coach jacket, dan outerwear'),
  (6, 'Sepatu', 'Sneakers, sepatu kasual, dan sepatu boots layak pakai'),
  (7, 'Tas & Aksesoris', 'Sling bag, backpack, tote bag, dan aksesoris streetwear')
ON CONFLICT (id_kategori) DO UPDATE
SET nama_kategori = EXCLUDED.nama_kategori,
    deskripsi = EXCLUDED.deskripsi;

SELECT setval('categories_id_kategori_seq', (SELECT MAX(id_kategori) FROM categories));