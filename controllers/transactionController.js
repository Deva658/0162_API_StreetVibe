const pool = require('../config/db');

const MAX_PG_INT = 2147483647;
const POSITIVE_INT_REGEX = /^\d+$/;
const VALID_RESI_REGEX = /^[A-Za-z0-9-]{6,30}$/;

const SELLER_TRANSITIONS = {
  'Menunggu Pembayaran': ['Diproses Penjual', 'Dibatalkan'],
  'Diproses Penjual': ['Dikirim', 'Dibatalkan'],
  Dikirim: [],
};

const TRX_COLUMNS = `id_order AS id_transaksi, id_buyer, total_amount AS total_harga, payment_method AS metode_pembayaran,
  shipping_address AS alamat_pengiriman, courier AS kurir, tracking_number AS nomor_resi,
  order_status AS status_transaksi, order_date AS tanggal_transaksi`;
const RECEIPT_COLUMNS = `'SV-' || TO_CHAR(order_date, 'YYYYMMDD') || '-' || id_order AS kode_struk, order_date AS waktu_cetak, id_order AS id_receipt`;
const ITEM_QUERY = `SELECT o.id_order AS id_detail, p.id_product AS id_produk, o.total_amount AS harga_satuan, 1 AS jumlah,
  o.total_amount AS subtotal, p.product_name AS nama_produk, p.brand, p.size AS ukuran,
  p.condition_grade AS kondisi, p.image_url AS gambar_url, p.id_seller,
  c.category_name AS nama_kategori, s.nama AS nama_seller
  FROM orders o JOIN products p ON o.id_product = p.id_product
  JOIN categories c ON p.id_category = c.id_category
  JOIN users s ON p.id_seller = s.id_user WHERE o.id_order = $1`;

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

const parsePositiveQty = (raw) => {
  if (raw === undefined || raw === null || raw === '') return 1;
  if (typeof raw === 'number') {
    return Number.isInteger(raw) && raw > 0 && raw <= MAX_PG_INT ? raw : null;
  }
  if (typeof raw === 'string' && POSITIVE_INT_REGEX.test(raw.trim())) {
    const parsed = Number(raw.trim());
    return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= MAX_PG_INT ? parsed : null;
  }
  return null;
};

const createTransaction = async (req, res) => {
  const { metode_pembayaran, alamat_pengiriman, kurir, items, id_produk } = req.body || {};

  const rawItems =
    Array.isArray(items) && items.length > 0
      ? items
      : id_produk !== undefined
        ? [{ id_produk, jumlah: 1 }]
        : [];

  if (
    typeof metode_pembayaran !== 'string' || !metode_pembayaran.trim() ||
    typeof kurir !== 'string' || !kurir.trim() ||
    rawItems.length === 0
  ) {
    return res.status(400).json({
      message: 'Metode pembayaran, opsi kurir, dan daftar produk wajib diisi',
    });
  }

  const normalizedItems = [];
  const seenProductIds = new Set();

  for (const item of rawItems) {
    const productId = parsePositiveIntId(item && item.id_produk);
    const qty = parsePositiveQty(item && item.jumlah);
    if (!productId || !qty) {
      return res.status(400).json({ message: 'ID produk dan jumlah item tidak valid' });
    }
    if (seenProductIds.has(productId)) {
      return res.status(400).json({
        message: `Produk dengan ID ${productId} tidak boleh duplikat dalam satu pesanan`,
      });
    }
    seenProductIds.add(productId);
    normalizedItems.push({ id_produk: productId, jumlah: qty });
  }

  if (normalizedItems.length !== 1 || normalizedItems[0].jumlah !== 1) {
    return res.status(400).json({ message: 'Satu pesanan hanya untuk satu produk preloved' });
  }

  // Urutkan ID produk untuk mencegah deadlock saat checkout bersamaan
  normalizedItems.sort((a, b) => a.id_produk - b.id_produk);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const buyerRes = await client.query(
      'SELECT alamat FROM users WHERE id_user = $1',
      [req.user.id_user]
    );
    const inputAlamat = typeof alamat_pengiriman === 'string' ? alamat_pengiriman.trim() : '';
    const finalAddress = inputAlamat || (buyerRes.rows[0] && buyerRes.rows[0].alamat);

    if (!finalAddress) {
      throw new Error('Alamat pengiriman wajib diisi pada checkout atau profil akun');
    }

    const { id_produk } = normalizedItems[0];
    const productRes = await client.query(
      'SELECT id_seller, price, status FROM products WHERE id_product = $1 FOR UPDATE',
      [id_produk]
    );
    const product = productRes.rows[0];
    if (!product) throw new Error('Produk tidak ditemukan');
    if (product.id_seller === req.user.id_user) throw new Error('Anda tidak dapat membeli produk milik sendiri');
    if (product.status !== 'Tersedia') throw new Error('Produk sudah terjual');

    // id_product bersifat UNIQUE (SRS): pesanan lama yang batal harus diganti
    await client.query("DELETE FROM orders WHERE id_product = $1 AND order_status = 'Dibatalkan'", [id_produk]);
    const trxRes = await client.query(
      `INSERT INTO orders (id_buyer, id_product, shipping_address, courier, payment_method, total_amount)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${TRX_COLUMNS}, ${RECEIPT_COLUMNS}`,
      [req.user.id_user, id_produk, finalAddress.trim(), kurir.trim(), metode_pembayaran.trim(), product.price]
    );
    const transaction = trxRes.rows[0];
    await client.query("UPDATE products SET status = 'Terjual' WHERE id_product = $1", [id_produk]);
    const validatedItems = (await client.query(ITEM_QUERY, [transaction.id_transaksi])).rows;

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Checkout berhasil, pesanan dan E-Receipt telah dibuat',
      transaction,
      items: validatedItems,
      e_receipt: {
        id_receipt: transaction.id_receipt,
        id_transaksi: transaction.id_transaksi,
        kode_struk: transaction.kode_struk,
        waktu_cetak: transaction.waktu_cetak,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ message: err.message || 'Gagal memproses transaksi' });
  } finally {
    client.release();
  }
};

const getTransactions = async (req, res) => {
  const { status, search } = req.query;

  try {
    let query = `
      SELECT ${TRX_COLUMNS}, ${RECEIPT_COLUMNS}, u.nama AS nama_buyer, u.no_telp AS no_hp_buyer
      FROM orders o
      JOIN users u ON o.id_buyer = u.id_user
      WHERE (o.id_buyer = $1 OR EXISTS (
        SELECT 1 FROM products p WHERE p.id_product = o.id_product AND p.id_seller = $1))
    `;
    const params = [req.user.id_user];

    if (status && String(status).trim() !== '') {
      params.push(String(status).trim());
      query += ` AND LOWER(o.order_status) = LOWER($${params.length})`;
    }

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      query += ` AND (o.tracking_number ILIKE $${params.length} OR EXISTS (
        SELECT 1 FROM products p WHERE p.id_product = o.id_product AND p.product_name ILIKE $${params.length}))`;
    }

    query += ' ORDER BY o.order_date DESC, o.id_order DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil riwayat transaksi', error: err.message });
  }
};

const getTransactionById = async (req, res) => {
  const transactionId = parsePositiveIntId(req.params.id);
  if (!transactionId) {
    return res.status(400).json({ message: 'ID transaksi tidak valid' });
  }

  try {
    const trxRes = await pool.query(
      `SELECT ${TRX_COLUMNS}, ${RECEIPT_COLUMNS}, u.nama AS nama_buyer, u.email AS email_buyer,
              u.no_telp AS no_hp_buyer
       FROM orders JOIN users u ON id_buyer = u.id_user
       WHERE id_order = $1`,
      [transactionId]
    );

    if (trxRes.rows.length === 0) {
      return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    }

    const transaction = trxRes.rows[0];

    const itemsRes = await pool.query(ITEM_QUERY, [transactionId]);

    const isBuyerOwner = transaction.id_buyer === req.user.id_user;
    const isSellerInvolved = itemsRes.rows.some((item) => item.id_seller === req.user.id_user);

    if (!isBuyerOwner && !isSellerInvolved) {
      return res.status(403).json({ message: 'Anda tidak memiliki akses melihat detail transaksi ini' });
    }

    res.json({
      transaction: {
        id_transaksi: transaction.id_transaksi,
        id_buyer: transaction.id_buyer,
        nama_buyer: transaction.nama_buyer,
        email_buyer: transaction.email_buyer,
        no_hp_buyer: transaction.no_hp_buyer,
        alamat_pengiriman: transaction.alamat_pengiriman,
        kurir: transaction.kurir,
        nomor_resi: transaction.nomor_resi,
        tanggal_transaksi: transaction.tanggal_transaksi,
        total_harga: transaction.total_harga,
        metode_pembayaran: transaction.metode_pembayaran,
        status_transaksi: transaction.status_transaksi,
      },
      items: itemsRes.rows,
      e_receipt: transaction.id_receipt
        ? {
            id_receipt: transaction.id_receipt,
            id_transaksi: transaction.id_transaksi,
            kode_struk: transaction.kode_struk,
            waktu_cetak: transaction.waktu_cetak,
          }
        : null,
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil detail transaksi', error: err.message });
  }
};

const updateTransactionStatus = async (req, res) => {
  const transactionId = parsePositiveIntId(req.params.id);
  if (!transactionId) {
    return res.status(400).json({ message: 'ID transaksi tidak valid' });
  }

  const { status_transaksi, nomor_resi } = req.body || {};
  const allowedStatus = [
    'Menunggu Pembayaran',
    'Diproses Penjual',
    'Dikirim',
    'Selesai',
    'Dibatalkan',
  ];

  const statusClean = typeof status_transaksi === 'string' ? status_transaksi.trim() : '';
  if (!allowedStatus.includes(statusClean)) {
    return res.status(400).json({
      message: `Status transaksi tidak valid. Pilihan yang diizinkan: ${allowedStatus.join(', ')}`,
    });
  }

  const resiTrimmed = typeof nomor_resi === 'string' ? nomor_resi.trim() : '';
  if (statusClean === 'Dikirim') {
    if (!resiTrimmed) {
      return res.status(400).json({
        message: 'Nomor resi pengiriman wajib diisi saat mengubah status menjadi Dikirim',
      });
    }
    if (!VALID_RESI_REGEX.test(resiTrimmed)) {
      return res.status(400).json({
        message: 'Nomor resi 6–30 karakter (hanya huruf, angka, atau tanda hubung tanpa spasi)',
      });
    }
  } else if (resiTrimmed && !VALID_RESI_REGEX.test(resiTrimmed)) {
    return res.status(400).json({
      message: 'Nomor resi 6–30 karakter (hanya huruf, angka, atau tanda hubung tanpa spasi)',
    });
  }

  let client;

  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const trxRes = await client.query(
      `SELECT ${TRX_COLUMNS} FROM orders WHERE id_order = $1 FOR UPDATE`,
      [transactionId]
    );

    if (trxRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    }

    const currentTrx = trxRes.rows[0];

    if (['Selesai', 'Dibatalkan'].includes(currentTrx.status_transaksi)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: `Pesanan yang sudah ${currentTrx.status_transaksi} tidak dapat diubah lagi`,
      });
    }

    const isBuyerOwner = currentTrx.id_buyer === req.user.id_user;
    const ownershipRes = await client.query(
      `SELECT 1 FROM orders o JOIN products p ON o.id_product = p.id_product
       WHERE o.id_order = $1 AND p.id_seller = $2`,
      [transactionId, req.user.id_user]
    );
    const isSellerInvolved = ownershipRes.rows.length > 0;

    if (!isBuyerOwner && !isSellerInvolved) {
      await client.query('ROLLBACK');
      return res.status(403).json({ message: 'Anda tidak memiliki akses mengubah pesanan ini' });
    }

    if (isSellerInvolved && !isBuyerOwner) {
      if (!['Diproses Penjual', 'Dikirim', 'Dibatalkan'].includes(statusClean)) {
        await client.query('ROLLBACK');
        return res.status(403).json({
          message:
            'Penjual hanya dapat mengubah status menjadi Diproses Penjual, Dikirim, atau Dibatalkan',
        });
      }

      const nextAllowed = SELLER_TRANSITIONS[currentTrx.status_transaksi] || [];
      if (!nextAllowed.includes(statusClean)) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          message: `Status "${currentTrx.status_transaksi}" tidak dapat diubah menjadi "${statusClean}"`,
        });
      }
    } else {
      const buyerAllowed =
        (statusClean === 'Selesai' && currentTrx.status_transaksi === 'Dikirim') ||
        (statusClean === 'Dibatalkan' && currentTrx.status_transaksi === 'Menunggu Pembayaran');

      if (!buyerAllowed) {
        await client.query('ROLLBACK');
        return res.status(403).json({
          message:
            'Pembeli hanya dapat mengonfirmasi pesanan Selesai saat status Dikirim atau membatalkan pesanan yang masih Menunggu Pembayaran',
        });
      }
    }

    if (statusClean === 'Dibatalkan' && currentTrx.status_transaksi !== 'Dibatalkan') {
      await client.query(
        "UPDATE products SET status = 'Tersedia' WHERE id_product = (SELECT id_product FROM orders WHERE id_order = $1)",
        [transactionId]
      );
    }

    const finalResi = resiTrimmed || currentTrx.nomor_resi;

    const updateRes = await client.query(
      `UPDATE orders SET order_status = $1, tracking_number = $2
       WHERE id_order = $3 RETURNING ${TRX_COLUMNS}`,
      [statusClean, finalResi, transactionId]
    );

    await client.query('COMMIT');

    res.json({
      message: `Status pesanan berhasil diubah menjadi ${statusClean}`,
      transaction: updateRes.rows[0],
    });
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }
    res.status(500).json({ message: 'Gagal memperbarui status pesanan', error: err.message });
  } finally {
    if (client) {
      client.release();
    }
  }
};

const deleteTransaction = async (req, res) => {
  const id = parsePositiveIntId(req.params.id);
  if (!id) return res.status(400).json({ message: 'ID transaksi tidak valid' });
  try {
    const result = await pool.query(
      `DELETE FROM orders o USING products p
       WHERE o.id_order = $1 AND p.id_product = o.id_product
         AND o.order_status = 'Dibatalkan' AND (o.id_buyer = $2 OR p.id_seller = $2)`,
      [id, req.user.id_user]
    );
    if (!result.rowCount) {
      return res.status(400).json({ message: 'Hanya pesanan Anda yang berstatus Dibatalkan yang dapat dihapus' });
    }
    res.json({ message: 'Pesanan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ message: 'Gagal menghapus pesanan', error: err.message });
  }
};

module.exports = {
  deleteTransaction,
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransactionStatus,
};