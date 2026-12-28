const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

const VALID_KONDISI = ['Like New', 'Very Good', 'Good', 'Fair'];
const VALID_STATUS = ['Tersedia', 'Terjual'];
const MAX_PG_INT = 2147483647;
const POSITIVE_INT_REGEX = /^\d+$/;
const THOUSANDS_DOT_REGEX = /^\d{1,3}(\.\d{3})+$/;
const UPLOAD_PRODUCTS_DIR = path.resolve(__dirname, '..', 'uploads', 'products');

const removeUploadedFile = (file) => {
  if (file && file.path) {
    fs.unlink(file.path, () => {});
  }
};

const removeFileByUrl = (gambarUrl) => {
  if (typeof gambarUrl !== 'string' || !gambarUrl.startsWith('/uploads/products/')) {
    return;
  }
  const fileName = path.basename(gambarUrl);
  const fullPath = path.resolve(UPLOAD_PRODUCTS_DIR, fileName);
  if (path.dirname(fullPath) === UPLOAD_PRODUCTS_DIR) {
    fs.unlink(fullPath, () => {});
  }
};

const parsePositiveIntId = (value) => {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 && value <= MAX_PG_INT ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!POSITIVE_INT_REGEX.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= MAX_PG_INT ? parsed : null;
  }
  return null;
};

const parseHargaInteger = (rawValue, { allowZero = false } = {}) => {
  const minVal = allowZero ? 0 : 1;

  if (rawValue === undefined || rawValue === null) {
    return { error: 'Harga wajib diisi' };
  }

  if (typeof rawValue === 'number') {
    if (!Number.isFinite(rawValue) || !Number.isInteger(rawValue)) {
      return { error: 'Harga harus berupa bilangan bulat tanpa desimal' };
    }
    if (rawValue < minVal || rawValue > MAX_PG_INT) {
      return { error: `Harga harus antara ${minVal} sampai ${MAX_PG_INT.toLocaleString('id-ID')}` };
    }
    return { value: rawValue };
  }

  if (typeof rawValue !== 'string') {
    return { error: 'Format harga tidak valid' };
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { error: 'Harga wajib diisi' };
  }

  let digits;
  if (POSITIVE_INT_REGEX.test(trimmed)) {
    digits = trimmed;
  } else if (THOUSANDS_DOT_REGEX.test(trimmed)) {
    digits = trimmed.replace(/\./g, '');
  } else {
    return {
      error: 'Format harga harus bilangan bulat, contoh: 1999999 atau 1.999.999',
    };
  }

  const parsed = Number(digits);
  if (!Number.isSafeInteger(parsed) || parsed < minVal || parsed > MAX_PG_INT) {
    return { error: `Harga harus antara ${minVal} sampai ${MAX_PG_INT.toLocaleString('id-ID')}` };
  }

  return { value: parsed };
};

const PRODUCT_SELECT = `
  SELECT p.id_product AS id_produk, p.id_seller, p.id_category AS id_kategori,
         p.product_name AS nama_produk, p.brand, p.description AS deskripsi, p.size AS ukuran,
         p.condition_grade AS kondisi, p.price AS harga, p.status, p.image_url AS gambar_url,
         CASE WHEN p.status = 'Tersedia' THEN 1 ELSE 0 END AS stok,
         c.category_name AS nama_kategori, u.nama AS nama_seller,
         u.no_telp AS no_hp_seller, u.alamat AS alamat_seller
  FROM products p
  JOIN categories c ON p.id_category = c.id_category
  JOIN users u ON p.id_seller = u.id_user`;

const getCategories = async (req, res) => {
  try {
    const result = await pool.query('SELECT id_category AS id_kategori, category_name AS nama_kategori, deskripsi FROM categories WHERE category_name ILIKE $1 OR deskripsi ILIKE $1 ORDER BY id_category',
      [`%${String(req.query.search || '').trim()}%`]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil data kategori', error: err.message });
  }
};

const createCategory = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Hanya akun seller yang dapat mengelola kategori' });
  }

  const { nama_kategori, deskripsi } = req.body || {};
  if (typeof nama_kategori !== 'string' || !nama_kategori.trim()) {
    return res.status(400).json({ message: 'Nama kategori wajib diisi' });
  }

  const cleanDeskripsi =
    typeof deskripsi === 'string' && deskripsi.trim() ? deskripsi.trim() : null;
  if (!cleanDeskripsi) {
    return res.status(400).json({ message: 'Deskripsi kategori wajib diisi' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO categories (category_name, deskripsi) VALUES ($1, $2) RETURNING id_category AS id_kategori, category_name AS nama_kategori, deskripsi',
      [nama_kategori.trim(), cleanDeskripsi]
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

  const categoryId = parsePositiveIntId(req.params.id);
  if (!categoryId) {
    return res.status(400).json({ message: 'ID kategori tidak valid' });
  }

  const { nama_kategori, deskripsi } = req.body || {};
  let nextNama = null;
  if (nama_kategori !== undefined) {
    if (typeof nama_kategori !== 'string' || !nama_kategori.trim()) {
      return res.status(400).json({ message: 'Nama kategori tidak boleh kosong' });
    }
    nextNama = nama_kategori.trim();
  }

  const hasDeskripsi = deskripsi !== undefined;
  const nextDeskripsi =
    typeof deskripsi === 'string' && deskripsi.trim() ? deskripsi.trim() : null;

  try {
    const result = await pool.query(
      `UPDATE categories
       SET category_name = COALESCE($1, category_name),
           deskripsi = CASE WHEN $2::boolean THEN COALESCE($3::varchar, deskripsi) ELSE deskripsi END
       WHERE id_category = $4
       RETURNING id_category AS id_kategori, category_name AS nama_kategori, deskripsi`,
      [nextNama, hasDeskripsi, nextDeskripsi, categoryId]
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

  const categoryId = parsePositiveIntId(req.params.id);
  if (!categoryId) {
    return res.status(400).json({ message: 'ID kategori tidak valid' });
  }

  try {
    const result = await pool.query(
      'DELETE FROM categories WHERE id_category = $1 RETURNING id_category',
      [categoryId]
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

  let query = `${PRODUCT_SELECT} WHERE 1=1`;
  const params = [];

  if (status && String(status).toLowerCase() !== 'all') {
    params.push(String(status).trim());
    query += ` AND LOWER(p.status) = LOWER($${params.length})`;
  } else if (!status && !id_seller) {
    params.push('Tersedia');
    query += ` AND p.status = $${params.length}`;
  }

  if (kategori !== undefined && String(kategori).trim() !== '') {
    const katStr = String(kategori).trim();
    if (POSITIVE_INT_REGEX.test(katStr)) {
      const katId = parsePositiveIntId(katStr);
      if (!katId) {
        return res.status(400).json({ message: 'Filter kategori tidak valid' });
      }
      params.push(katId);
      query += ` AND p.id_category = $${params.length}`;
    } else {
      params.push(katStr);
      query += ` AND LOWER(c.category_name) = LOWER($${params.length})`;
    }
  }

  if (search !== undefined && String(search).trim() !== '') {
    params.push(`%${String(search).trim()}%`);
    query += ` AND (
      LOWER(p.product_name) LIKE LOWER($${params.length})
      OR LOWER(p.brand) LIKE LOWER($${params.length})
      OR LOWER(COALESCE(p.description, '')) LIKE LOWER($${params.length})
    )`;
  }

  if (ukuran !== undefined && String(ukuran).trim() !== '') {
    params.push(String(ukuran).trim());
    query += ` AND LOWER(p.size) = LOWER($${params.length})`;
  }

  if (kondisi !== undefined && String(kondisi).trim() !== '') {
    params.push(String(kondisi).trim());
    query += ` AND LOWER(p.condition_grade) = LOWER($${params.length})`;
  }

  if (min_harga !== undefined && String(min_harga).trim() !== '') {
    const minCheck = parseHargaInteger(String(min_harga), { allowZero: true });
    if (minCheck.error) {
      return res.status(400).json({ message: `Filter min_harga tidak valid: ${minCheck.error}` });
    }
    params.push(minCheck.value);
    query += ` AND p.price >= $${params.length}`;
  }

  if (max_harga !== undefined && String(max_harga).trim() !== '') {
    const maxCheck = parseHargaInteger(String(max_harga), { allowZero: true });
    if (maxCheck.error) {
      return res.status(400).json({ message: `Filter max_harga tidak valid: ${maxCheck.error}` });
    }
    params.push(maxCheck.value);
    query += ` AND p.price <= $${params.length}`;
  }

  if (id_seller !== undefined && String(id_seller).trim() !== '') {
    const sellerId = parsePositiveIntId(String(id_seller));
    if (!sellerId) {
      return res.status(400).json({ message: 'Filter id_seller tidak valid' });
    }
    params.push(sellerId);
    query += ` AND p.id_seller = $${params.length}`;
  }

  query += ' ORDER BY p.id_product DESC';

  try {
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil data produk', error: err.message });
  }
};

const getProductById = async (req, res) => {
  const productId = parsePositiveIntId(req.params.id);
  if (!productId) {
    return res.status(400).json({ message: 'ID produk tidak valid' });
  }

  try {
    const result = await pool.query(
      `${PRODUCT_SELECT} WHERE p.id_product = $1`,
      [productId]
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
    removeUploadedFile(req.file);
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
  } = req.body || {};

  const categoryId = parsePositiveIntId(id_kategori);
  if (!categoryId) {
    removeUploadedFile(req.file);
    return res.status(400).json({ message: 'ID kategori wajib berupa bilangan bulat positif' });
  }

  if (
    typeof nama_produk !== 'string' || !nama_produk.trim() ||
    typeof brand !== 'string' || !brand.trim() ||
    typeof ukuran !== 'string' || !ukuran.trim() ||
    typeof kondisi !== 'string' || !kondisi.trim()
  ) {
    removeUploadedFile(req.file);
    return res.status(400).json({
      message: 'Kategori, nama produk, brand, ukuran, kondisi, dan harga wajib diisi',
    });
  }

  const kondisiClean = kondisi.trim();
  if (!VALID_KONDISI.includes(kondisiClean)) {
    removeUploadedFile(req.file);
    return res.status(400).json({
      message: `Kondisi harus salah satu dari: ${VALID_KONDISI.join(', ')}`,
    });
  }

  const hargaCheck = parseHargaInteger(harga);
  if (hargaCheck.error) {
    removeUploadedFile(req.file);
    return res.status(400).json({ message: hargaCheck.error });
  }

  const cleanDeskripsi =
    typeof deskripsi === 'string' && deskripsi.trim() ? deskripsi.trim() : null;
  const finalImageUrl = req.file
    ? `/uploads/products/${req.file.filename}`
    : typeof gambar_url === 'string' && gambar_url.trim()
      ? gambar_url.trim()
      : null;

  if (!cleanDeskripsi || !finalImageUrl) {
    removeUploadedFile(req.file);
    return res.status(400).json({ message: 'Deskripsi dan foto produk wajib diisi' });
  }

  try {
    const inserted = await pool.query(
      `INSERT INTO products (
        id_seller, id_category, product_name, brand, description, size, condition_grade, price, status, image_url
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Tersedia', $9)
      RETURNING id_product`,
      [
        req.user.id_user,
        categoryId,
        nama_produk.trim(),
        brand.trim(),
        cleanDeskripsi,
        ukuran.trim(),
        kondisiClean,
        hargaCheck.value,
        finalImageUrl,
      ]
    );

    const detailRes = await pool.query(
      `${PRODUCT_SELECT} WHERE p.id_product = $1`,
      [inserted.rows[0].id_product]
    );

    res.status(201).json({
      message: 'Produk preloved berhasil ditambahkan',
      product: detailRes.rows[0],
    });
  } catch (err) {
    removeUploadedFile(req.file);
    if (err.code === '23503') {
      return res.status(400).json({ message: 'Kategori tidak ditemukan' });
    }
    if (err.code === '22003') {
      return res.status(400).json({ message: 'Nilai angka melebihi batas yang diizinkan' });
    }
    res.status(500).json({ message: 'Gagal menambahkan produk', error: err.message });
  }
};

const updateProduct = async (req, res) => {
  if (req.user.role !== 'seller') {
    removeUploadedFile(req.file);
    return res.status(403).json({ message: 'Hanya akun seller yang dapat mengubah produk' });
  }

  const productId = parsePositiveIntId(req.params.id);
  if (!productId) {
    removeUploadedFile(req.file);
    return res.status(400).json({ message: 'ID produk tidak valid' });
  }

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
  } = req.body || {};

  let nextKategori = null;
  if (id_kategori !== undefined) {
    nextKategori = parsePositiveIntId(id_kategori);
    if (!nextKategori) {
      removeUploadedFile(req.file);
      return res.status(400).json({ message: 'ID kategori tidak valid' });
    }
  }

  let nextNama = null;
  if (nama_produk !== undefined) {
    if (typeof nama_produk !== 'string' || !nama_produk.trim()) {
      removeUploadedFile(req.file);
      return res.status(400).json({ message: 'Nama produk tidak boleh kosong' });
    }
    nextNama = nama_produk.trim();
  }

  let nextBrand = null;
  if (brand !== undefined) {
    if (typeof brand !== 'string' || !brand.trim()) {
      removeUploadedFile(req.file);
      return res.status(400).json({ message: 'Brand tidak boleh kosong' });
    }
    nextBrand = brand.trim();
  }

  let nextUkuran = null;
  if (ukuran !== undefined) {
    if (typeof ukuran !== 'string' || !ukuran.trim()) {
      removeUploadedFile(req.file);
      return res.status(400).json({ message: 'Ukuran tidak boleh kosong' });
    }
    nextUkuran = ukuran.trim();
  }

  let nextKondisi = null;
  if (kondisi !== undefined) {
    const kondisiClean = typeof kondisi === 'string' ? kondisi.trim() : '';
    if (!VALID_KONDISI.includes(kondisiClean)) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        message: `Kondisi harus salah satu dari: ${VALID_KONDISI.join(', ')}`,
      });
    }
    nextKondisi = kondisiClean;
  }

  let parsedHarga = null;
  if (harga !== undefined) {
    const hargaCheck = parseHargaInteger(harga);
    if (hargaCheck.error) {
      removeUploadedFile(req.file);
      return res.status(400).json({ message: hargaCheck.error });
    }
    parsedHarga = hargaCheck.value;
  }

  let requestedStatus = null;
  if (status !== undefined) {
    const statusClean = typeof status === 'string' ? status.trim() : '';
    if (!VALID_STATUS.includes(statusClean)) {
      removeUploadedFile(req.file);
      return res.status(400).json({
        message: `Status harus bernilai ${VALID_STATUS.join(' atau ')}`,
      });
    }
    requestedStatus = statusClean;
  }

  const hasDeskripsi = deskripsi !== undefined;
  const nextDeskripsi =
    typeof deskripsi === 'string' && deskripsi.trim() ? deskripsi.trim() : null;

  try {
    const checkProduct = await pool.query('SELECT id_seller, status, image_url AS gambar_url FROM products WHERE id_product = $1', [productId]);
    if (checkProduct.rows.length === 0) {
      removeUploadedFile(req.file);
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }

    const existing = checkProduct.rows[0];
    if (existing.id_seller !== req.user.id_user) {
      removeUploadedFile(req.file);
      return res.status(403).json({ message: 'Anda tidak memiliki akses untuk mengubah produk ini' });
    }

    // Kunci edit untuk produk yang sudah Terjual
    if (existing.status === 'Terjual') {
      removeUploadedFile(req.file);
      return res.status(400).json({
        message: 'Produk yang sudah Terjual tidak dapat diubah lagi',
      });
    }

    const nextStatus = requestedStatus ?? existing.status;
    const nextImageUrl = req.file
      ? `/uploads/products/${req.file.filename}`
      : typeof gambar_url === 'string' && gambar_url.trim()
        ? gambar_url.trim()
        : null;

    await pool.query(
      `UPDATE products
       SET id_category = COALESCE($1, id_category),
           product_name = COALESCE($2, product_name),
           brand = COALESCE($3, brand),
           description = CASE WHEN $4::boolean THEN COALESCE($5::text, description) ELSE description END,
           size = COALESCE($6, size),
           condition_grade = COALESCE($7, condition_grade),
           price = COALESCE($8, price),
           status = $9,
           image_url = COALESCE($10, image_url)
       WHERE id_product = $11`,
      [
        nextKategori,
        nextNama,
        nextBrand,
        hasDeskripsi,
        nextDeskripsi,
        nextUkuran,
        nextKondisi,
        parsedHarga,
        nextStatus,
        nextImageUrl,
        productId,
      ]
    );

    if (nextImageUrl && existing.gambar_url && existing.gambar_url !== nextImageUrl) {
      removeFileByUrl(existing.gambar_url);
    }

    const detailRes = await pool.query(
      `${PRODUCT_SELECT} WHERE p.id_product = $1`,
      [productId]
    );

    res.json({
      message: 'Produk berhasil diperbarui',
      product: detailRes.rows[0],
    });
  } catch (err) {
    removeUploadedFile(req.file);
    if (err.code === '23503') {
      return res.status(400).json({ message: 'Kategori tidak ditemukan' });
    }
    if (err.code === '22003') {
      return res.status(400).json({ message: 'Nilai angka melebihi batas yang diizinkan' });
    }
    res.status(500).json({ message: 'Gagal memperbarui produk', error: err.message });
  }
};

const deleteProduct = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({ message: 'Hanya akun seller yang dapat menghapus produk' });
  }

  const productId = parsePositiveIntId(req.params.id);
  if (!productId) {
    return res.status(400).json({ message: 'ID produk tidak valid' });
  }

  try {
    const checkProduct = await pool.query('SELECT id_seller, status, image_url AS gambar_url FROM products WHERE id_product = $1', [productId]);
    if (checkProduct.rows.length === 0) {
      return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }

    const existing = checkProduct.rows[0];
    if (existing.id_seller !== req.user.id_user) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses untuk menghapus produk ini' });
    }

    // Kunci hapus untuk produk yang sudah Terjual
    if (existing.status === 'Terjual') {
      return res.status(400).json({
        message: 'Produk yang sudah Terjual tidak dapat dihapus',
      });
    }

    await pool.query('DELETE FROM products WHERE id_product = $1', [productId]);
    removeFileByUrl(existing.gambar_url);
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