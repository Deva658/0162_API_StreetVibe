DROP TABLE IF EXISTS e_receipts, transaction_details, transactions, orders, products, categories, users CASCADE;
CREATE TABLE users (
  id_user SERIAL PRIMARY KEY, nama VARCHAR(100) NOT NULL, email VARCHAR(120) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL, no_telp VARCHAR(20) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('Buyer','Seller')), alamat VARCHAR(255) NOT NULL,
  refresh_token TEXT -- kolom teknis untuk REQ-2 s.d. REQ-4
);
CREATE TABLE categories (
  id_category SERIAL PRIMARY KEY, category_name VARCHAR(50) UNIQUE NOT NULL, deskripsi VARCHAR(255) NOT NULL
);
CREATE TABLE products (
  id_product SERIAL PRIMARY KEY,
  id_seller INTEGER NOT NULL REFERENCES users(id_user),
  id_category INTEGER NOT NULL REFERENCES categories(id_category),
  product_name VARCHAR(150) NOT NULL, brand VARCHAR(80) NOT NULL, size VARCHAR(20) NOT NULL,
  condition_grade VARCHAR(30) NOT NULL CHECK (condition_grade IN ('Like New','Very Good','Good','Fair')),
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0), description TEXT NOT NULL, image_url TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Tersedia' CHECK (status IN ('Tersedia','Terjual'))
);
CREATE TABLE orders (
  id_order SERIAL PRIMARY KEY,
  id_buyer INTEGER NOT NULL REFERENCES users(id_user),
  id_product INTEGER UNIQUE NOT NULL REFERENCES products(id_product),
  shipping_address TEXT NOT NULL, courier VARCHAR(50) NOT NULL, payment_method VARCHAR(50) NOT NULL,
  tracking_number VARCHAR(60), total_amount NUMERIC(12,2) NOT NULL,
  order_status VARCHAR(30) NOT NULL DEFAULT 'Menunggu Pembayaran'
    CHECK (order_status IN ('Menunggu Pembayaran','Diproses Penjual','Dikirim','Selesai','Dibatalkan')),
  order_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO categories (category_name, deskripsi) VALUES
 ('Celana','Celana panjang dan pendek preloved'),('Baju/Kemeja','Kemeja, polo, dan atasan berkerah'),
 ('Kaos','Kaos grafis dan polos'),('Topi','Snapback, beanie, bucket hat'),
 ('Jaket & Outerwear','Jaket, hoodie, crewneck'),('Sepatu','Sneakers dan boots'),('Tas & Aksesoris','Tas dan aksesoris');
