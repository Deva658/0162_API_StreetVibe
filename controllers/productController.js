const pool = require('../config/db');

const getCategories = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM categories ORDER BY id_kategori ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil data kategori', error: err.message });
  }
};

const getAllProducts = async (req, res) => {
  const { kategori, search } = req.query;
  let query = `
    SELECT p.*, c.nama_kategori, u.nama AS nama_seller
    FROM products p
    JOIN categories c ON p.id_kategori = c.id_kategori
    JOIN users u ON p.id_seller = u.id_user
    WHERE 1=1
  `;
  const params = [];

  if (kategori) {
    params.push(kategori);
    query += ` AND LOWER(c.nama_kategori) = LOWER($${params.length})`;
  }

  if (search) {
    params.push(`%${search}%`);
    query += ` AND LOWER(p.nama_produk) LIKE LOWER($${params.length})`;
  }

  query += ' ORDER BY p.created_at DESC';

  try {
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil data produk', error: err.message });
  }
};

const createProduct = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Hanya akun seller yang dapat menambah produk' });
  }

  const { id_kategori, nama_produk, deskripsi, ukuran, kondisi, harga, stok, gambar_url } = req.body;

  if (!id_kategori || !nama_produk || !ukuran || !kondisi || !harga) {
    return res.status(400).json({ message: 'Kategori, nama produk, ukuran, kondisi, dan harga wajib diisi' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO products (id_seller, id_kategori, nama_produk, deskripsi, ukuran, kondisi, harga, stok, gambar_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        req.user.id_user,
        id_kategori,
        nama_produk,
        deskripsi || null,
        ukuran,
        kondisi,
        harga,
        stok || 1,
        gambar_url || null,
      ]
    );

    res.status(201).json({
      message: 'Produk berhasil ditambahkan',
      product: result.rows[0],
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menambahkan produk', error: err.message });
  }
};

module.exports = { getCategories, getAllProducts, createProduct };