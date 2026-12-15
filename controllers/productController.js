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

const getProductById = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT p.*, c.nama_kategori, u.nama AS nama_seller, u.no_hp AS no_hp_seller, u.alamat AS alamat_seller
       FROM products p
       JOIN categories c ON p.id_kategori = c.id_kategori
       JOIN users u ON p.id_seller = u.id_user
       WHERE p.id_produk = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil detail produk', error: err.message });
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

const updateProduct = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Hanya akun seller yang dapat mengubah produk' });
  }

  const { id } = req.params;
  const { id_kategori, nama_produk, deskripsi, ukuran, kondisi, harga, stok, gambar_url } = req.body;

  const validKondisi = ['Like New', 'Good', 'Fair'];
  if (kondisi && !validKondisi.includes(kondisi)) {
    return res.status(400).json({ message: 'Kondisi harus bernilai Like New, Good, atau Fair' });
  }

  try {
    const checkProduct = await pool.query('SELECT * FROM products WHERE id_produk = $1', [id]);
    if (checkProduct.rows.length === 0) {
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }

    if (checkProduct.rows[0].id_seller !== req.user.id_user) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses untuk mengubah produk ini' });
    }

    const result = await pool.query(
      `UPDATE products
       SET id_kategori = COALESCE($1, id_kategori),
           nama_produk = COALESCE($2, nama_produk),
           deskripsi = COALESCE($3, deskripsi),
           ukuran = COALESCE($4, ukuran),
           kondisi = COALESCE($5, kondisi),
           harga = COALESCE($6, harga),
           stok = COALESCE($7, stok),
           gambar_url = COALESCE($8, gambar_url)
       WHERE id_produk = $9
       RETURNING *`,
      [
        id_kategori ?? null,
        nama_produk ?? null,
        deskripsi ?? null,
        ukuran ?? null,
        kondisi ?? null,
        harga ?? null,
        stok ?? null,
        gambar_url ?? null,
        id,
      ]
    );

    res.json({
      message: 'Produk berhasil diperbarui',
      product: result.rows[0],
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui produk', error: err.message });
  }
};

const deleteProduct = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Hanya akun seller yang dapat menghapus produk' });
  }

  const { id } = req.params;

  try {
    const checkProduct = await pool.query('SELECT * FROM products WHERE id_produk = $1', [id]);
    if (checkProduct.rows.length === 0) {
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }

    if (checkProduct.rows[0].id_seller !== req.user.id_user) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses untuk menghapus produk ini' });
    }

    await pool.query('DELETE FROM products WHERE id_produk = $1', [id]);

    res.json({ message: 'Produk berhasil dihapus' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({
        message: 'Produk tidak dapat dihapus karena sudah tercatat dalam riwayat transaksi',
      });
    }
    res.status(500).json({ message: 'Gagal menghapus produk', error: err.message });
  }
};

module.exports = {
  getCategories,
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};