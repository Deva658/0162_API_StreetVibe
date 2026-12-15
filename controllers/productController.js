const pool = require('../config/db');

const VALID_KONDISI = ['Like New', 'Very Good', 'Good', 'Fair'];
const VALID_STATUS = ['Tersedia', 'Terjual'];
const getCategories = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM categories ORDER BY id_kategori ASC');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil data kategori', error: err.message });
  }
};

const createCategory = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Hanya akun seller yang dapat mengelola kategori' });
  }

  const { nama_kategori, deskripsi } = req.body;
  if (!nama_kategori || nama_kategori.trim() === '') {
    return res.status(400).json({ message: 'Nama kategori wajib diisi' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO categories (nama_kategori, deskripsi) VALUES ($1, $2) RETURNING *',
      [nama_kategori.trim(), deskripsi || null]
    );
    res.status(201).json({
      message: 'Kategori berhasil ditambahkan',
      category: result.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ message: 'Nama kategori sudah terdaftar' });
    }
    res.status(500).json({ message: 'Gagal menambahkan kategori', error: err.message });
  }
};

const updateCategory = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Hanya akun seller yang dapat mengelola kategori' });
  }

  const { id } = req.params;
  const { nama_kategori, deskripsi } = req.body;

  try {
    const result = await pool.query(
      `UPDATE categories
       SET nama_kategori = COALESCE($1, nama_kategori),
           deskripsi = COALESCE($2, deskripsi)
       WHERE id_kategori = $3
       RETURNING *`,
      [nama_kategori ? nama_kategori.trim() : null, deskripsi ?? null, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Kategori tidak ditemukan' });
    }

    res.json({
      message: 'Kategori berhasil diperbarui',
      category: result.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ message: 'Nama kategori sudah digunakan' });
    }
    res.status(500).json({ message: 'Gagal memperbarui kategori', error: err.message });
  }
};

const deleteCategory = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Hanya akun seller yang dapat mengelola kategori' });
  }

  const { id } = req.params;

  try {
    const result = await pool.query(
      'DELETE FROM categories WHERE id_kategori = $1 RETURNING *',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Kategori tidak ditemukan' });
    }

    res.json({ message: 'Kategori berhasil dihapus' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({
        message: 'Kategori tidak dapat dihapus karena masih digunakan oleh produk',
      });
    }
    res.status(500).json({ message: 'Gagal menghapus kategori', error: err.message });
  }
};

// ==================== KATALOG, SEARCH & MULTI-FILTER (REQ-7 s.d. REQ-11) ====================

const getAllProducts = async (req, res) => {
  const {
    kategori,
    search,
    ukuran,
    kondisi,
    min_harga,
    max_harga,
    status,
    id_seller,
  } = req.query;

  let query = `
    SELECT p.*, c.nama_kategori, u.nama AS nama_seller
    FROM products p
    JOIN categories c ON p.id_kategori = c.id_kategori
    JOIN users u ON p.id_seller = u.id_user
    WHERE 1=1
  `;
  const params = [];

  if (status && status.toLowerCase() !== 'all') {
    params.push(status);
    query += ` AND LOWER(p.status) = LOWER($${params.length})`;
  } else if (!status && !id_seller) {
    params.push('Tersedia');
    query += ` AND p.status = $${params.length}`;
  }

  if (kategori) {
    if (/^\d+$/.test(String(kategori))) {
      params.push(parseInt(kategori, 10));
      query += ` AND p.id_kategori = $${params.length}`;
    } else {
      params.push(kategori);
      query += ` AND LOWER(c.nama_kategori) = LOWER($${params.length})`;
    }
  }

  if (search) {
    params.push(`%${search}%`);
    query += ` AND (
      LOWER(p.nama_produk) LIKE LOWER($${params.length})
      OR LOWER(p.brand) LIKE LOWER($${params.length})
      OR LOWER(COALESCE(p.deskripsi, '')) LIKE LOWER($${params.length})
    )`;
  }

  if (ukuran) {
    params.push(ukuran);
    query += ` AND LOWER(p.ukuran) = LOWER($${params.length})`;
  }

  if (kondisi) {
    params.push(kondisi);
    query += ` AND LOWER(p.kondisi) = LOWER($${params.length})`;
  }

  if (min_harga) {
    params.push(Number(min_harga));
    query += ` AND p.harga >= $${params.length}`;
  }

  if (max_harga) {
    params.push(Number(max_harga));
    query += ` AND p.harga <= $${params.length}`;
  }

  if (id_seller) {
    params.push(parseInt(id_seller, 10));
    query += ` AND p.id_seller = $${params.length}`;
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

  const {
    id_kategori,
    nama_produk,
    brand,
    deskripsi,
    ukuran,
    kondisi,
    harga,
    gambar_url,
  } = req.body;

  if (!id_kategori || !nama_produk || !brand || !ukuran || !kondisi || !harga) {
    return res.status(400).json({
      message: 'Kategori, nama produk, brand, ukuran, kondisi, dan harga wajib diisi',
    });
  }

  if (!VALID_KONDISI.includes(kondisi)) {
    return res.status(400).json({
      message: `Kondisi harus salah satu dari: ${VALID_KONDISI.join(', ')}`,
    });
  }

  const finalImageUrl = req.file
    ? `/uploads/products/${req.file.filename}`
    : gambar_url || null;

  try {
    const result = await pool.query(
      `INSERT INTO products (
        id_seller, id_kategori, nama_produk, brand, deskripsi, ukuran, kondisi, harga, stok, status, gambar_url
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1, 'Tersedia', $9)
      RETURNING *`,
      [
        req.user.id_user,
        parseInt(id_kategori, 10),
        nama_produk.trim(),
        brand.trim(),
        deskripsi || null,
        ukuran.trim(),
        kondisi,
        Number(harga),
        finalImageUrl,
      ]
    );

    res.status(201).json({
      message: 'Produk preloved berhasil ditambahkan',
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
  const {
    id_kategori,
    nama_produk,
    brand,
    deskripsi,
    ukuran,
    kondisi,
    harga,
    status,
    gambar_url,
  } = req.body;

  if (kondisi && !VALID_KONDISI.includes(kondisi)) {
    return res.status(400).json({
      message: `Kondisi harus salah satu dari: ${VALID_KONDISI.join(', ')}`,
    });
  }

  if (status && !VALID_STATUS.includes(status)) {
    return res.status(400).json({
      message: `Status harus bernilai ${VALID_STATUS.join(' atau ')}`,
    });
  }

  try {
    const checkProduct = await pool.query('SELECT * FROM products WHERE id_produk = $1', [id]);
    if (checkProduct.rows.length === 0) {
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }

    const existing = checkProduct.rows[0];
    if (existing.id_seller !== req.user.id_user) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses untuk mengubah produk ini' });
    }

    const nextStatus = status ?? existing.status;
    const nextStok = nextStatus === 'Terjual' ? 0 : 1;
    const nextImageUrl = req.file
      ? `/uploads/products/${req.file.filename}`
      : gambar_url ?? null;

    const result = await pool.query(
      `UPDATE products
       SET id_kategori = COALESCE($1, id_kategori),
           nama_produk = COALESCE($2, nama_produk),
           brand = COALESCE($3, brand),
           deskripsi = COALESCE($4, deskripsi),
           ukuran = COALESCE($5, ukuran),
           kondisi = COALESCE($6, kondisi),
           harga = COALESCE($7, harga),
           status = $8,
           stok = $9,
           gambar_url = COALESCE($10, gambar_url)
       WHERE id_produk = $11
       RETURNING *`,
      [
        id_kategori ? parseInt(id_kategori, 10) : null,
        nama_produk ? nama_produk.trim() : null,
        brand ? brand.trim() : null,
        deskripsi ?? null,
        ukuran ? ukuran.trim() : null,
        kondisi ?? null,
        harga !== undefined ? Number(harga) : null,
        nextStatus,
        nextStok,
        nextImageUrl,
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
  createCategory,
  updateCategory,
  deleteCategory,
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};