const pool = require('../config/db');

const createTransaction = async (req, res) => {
  if (req.user.role !== 'buyer') {
    return res.status(403).json({ message: 'Hanya akun buyer yang dapat melakukan checkout' });
  }

  const { metode_pembayaran, alamat_pengiriman, kurir, items, id_produk } = req.body;

  const normalizedItems =
    Array.isArray(items) && items.length > 0
      ? items
      : id_produk
        ? [{ id_produk, jumlah: 1 }]
        : [];

  if (!metode_pembayaran || !kurir || normalizedItems.length === 0) {
    return res.status(400).json({
      message: 'Metode pembayaran, opsi kurir, dan daftar produk wajib diisi',
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const buyerRes = await client.query(
      'SELECT alamat FROM users WHERE id_user = $1',
      [req.user.id_user]
    );
    const finalAddress =
      (alamat_pengiriman && alamat_pengiriman.trim()) ||
      (buyerRes.rows[0] && buyerRes.rows[0].alamat);

    if (!finalAddress) {
      throw new Error('Alamat pengiriman wajib diisi pada checkout atau profil akun');
    }

    let totalHarga = 0;
    const validatedItems = [];

    for (const item of normalizedItems) {
      const qty = parseInt(item.jumlah, 10) || 1;
      if (!item.id_produk || qty <= 0) {
        throw new Error('ID produk dan jumlah item tidak valid');
      }

      const productRes = await client.query(
        `SELECT p.id_produk, p.id_seller, p.nama_produk, p.brand, p.ukuran, p.kondisi,
                p.harga, p.stok, p.status, c.nama_kategori
         FROM products p
         JOIN categories c ON p.id_kategori = c.id_kategori
         WHERE p.id_produk = $1
         FOR UPDATE OF p`,
        [item.id_produk]
      );

      if (productRes.rows.length === 0) {
        throw new Error(`Produk dengan ID ${item.id_produk} tidak ditemukan`);
      }

      const product = productRes.rows[0];

      if (product.id_seller === req.user.id_user) {
        throw new Error(`Anda tidak dapat membeli produk milik sendiri ("${product.nama_produk}")`);
      }

      if (product.status !== 'Tersedia' || product.stok < qty) {
        throw new Error(`Produk "${product.nama_produk}" sudah terjual atau stok tidak mencukupi`);
      }

      const subtotal = Number(product.harga) * qty;
      totalHarga += subtotal;

      validatedItems.push({
        id_produk: product.id_produk,
        nama_produk: product.nama_produk,
        brand: product.brand,
        nama_kategori: product.nama_kategori,
        ukuran: product.ukuran,
        kondisi: product.kondisi,
        harga_satuan: Number(product.harga),
        jumlah: qty,
        subtotal,
      });
    }

    const trxRes = await client.query(
      `INSERT INTO transactions (
         id_buyer, total_harga, metode_pembayaran, alamat_pengiriman, kurir, status_transaksi
       )
       VALUES ($1, $2, $3, $4, $5, 'Menunggu Pembayaran')
       RETURNING *`,
      [
        req.user.id_user,
        totalHarga,
        metode_pembayaran.trim(),
        finalAddress.trim(),
        kurir.trim(),
      ]
    );
    const transaction = trxRes.rows[0];

    for (const item of validatedItems) {
      await client.query(
        `INSERT INTO transaction_details (id_transaksi, id_produk, jumlah, subtotal)
         VALUES ($1, $2, $3, $4)`,
        [transaction.id_transaksi, item.id_produk, item.jumlah, item.subtotal]
      );

      await client.query(
        `UPDATE products
         SET stok = GREATEST(stok - $1, 0),
             status = CASE WHEN (stok - $1) <= 0 THEN 'Terjual' ELSE 'Tersedia' END
         WHERE id_produk = $2`,
        [item.jumlah, item.id_produk]
      );
    }

    const kodeStruk = `SV-${Date.now()}-${transaction.id_transaksi}`;
    const receiptRes = await client.query(
      `INSERT INTO e_receipts (id_transaksi, kode_struk)
       VALUES ($1, $2)
       RETURNING *`,
      [transaction.id_transaksi, kodeStruk]
    );

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Checkout berhasil, pesanan dan E-Receipt telah dibuat',
      transaction,
      items: validatedItems,
      e_receipt: receiptRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ message: err.message || 'Gagal memproses transaksi' });
  } finally {
    client.release();
  }
};

const getTransactions = async (req, res) => {
  const { status } = req.query;

  try {
    if (req.user.role === 'buyer') {
      let query = `
        SELECT t.*, er.kode_struk, er.waktu_cetak
        FROM transactions t
        LEFT JOIN e_receipts er ON t.id_transaksi = er.id_transaksi
        WHERE t.id_buyer = $1
      `;
      const params = [req.user.id_user];

      if (status) {
        params.push(status);
        query += ` AND LOWER(t.status_transaksi) = LOWER($${params.length})`;
      }

      query += ' ORDER BY t.tanggal_transaksi DESC';

      const result = await pool.query(query, params);
      return res.json(result.rows);
    }

    let query = `
      SELECT DISTINCT t.*, u.nama AS nama_buyer, u.no_hp AS no_hp_buyer,
             er.kode_struk, er.waktu_cetak
      FROM transactions t
      JOIN transaction_details td ON t.id_transaksi = td.id_transaksi
      JOIN products p ON td.id_produk = p.id_produk
      JOIN users u ON t.id_buyer = u.id_user
      LEFT JOIN e_receipts er ON t.id_transaksi = er.id_transaksi
      WHERE p.id_seller = $1
    `;
    const params = [req.user.id_user];

    if (status) {
      params.push(status);
      query += ` AND LOWER(t.status_transaksi) = LOWER($${params.length})`;
    }

    query += ' ORDER BY t.tanggal_transaksi DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil riwayat transaksi', error: err.message });
  }
};

const getTransactionById = async (req, res) => {
  const { id } = req.params;

  try {
    const trxRes = await pool.query(
      `SELECT t.*, u.nama AS nama_buyer, u.email AS email_buyer, u.no_hp AS no_hp_buyer,
              er.id_receipt, er.kode_struk, er.waktu_cetak
       FROM transactions t
       JOIN users u ON t.id_buyer = u.id_user
       LEFT JOIN e_receipts er ON t.id_transaksi = er.id_transaksi
       WHERE t.id_transaksi = $1`,
      [id]
    );

    if (trxRes.rows.length === 0) {
      return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    }

    const transaction = trxRes.rows[0];

    const itemsRes = await pool.query(
      `SELECT td.id_detail, td.id_produk, td.jumlah, td.subtotal,
              p.nama_produk, p.brand, p.ukuran, p.kondisi, p.harga AS harga_satuan,
              p.gambar_url, p.id_seller, c.nama_kategori, s.nama AS nama_seller
       FROM transaction_details td
       JOIN products p ON td.id_produk = p.id_produk
       JOIN categories c ON p.id_kategori = c.id_kategori
       JOIN users s ON p.id_seller = s.id_user
       WHERE td.id_transaksi = $1`,
      [id]
    );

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
      e_receipt: {
        id_receipt: transaction.id_receipt,
        kode_struk: transaction.kode_struk,
        waktu_cetak: transaction.waktu_cetak,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil detail transaksi', error: err.message });
  }
};

const updateTransactionStatus = async (req, res) => {
  const { id } = req.params;
  const { status_transaksi, nomor_resi } = req.body;
  const allowedStatus = [
    'Menunggu Pembayaran',
    'Diproses Penjual',
    'Dikirim',
    'Selesai',
    'Dibatalkan',
  ];

  if (!status_transaksi || !allowedStatus.includes(status_transaksi)) {
    return res.status(400).json({
      message: `Status tidak valid. Pilihan: ${allowedStatus.join(', ')}`,
    });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const trxRes = await client.query(
      'SELECT * FROM transactions WHERE id_transaksi = $1 FOR UPDATE',
      [id]
    );

    if (trxRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
    }

    const currentTrx = trxRes.rows[0];

    if (req.user.role === 'seller') {
      const ownershipRes = await client.query(
        `SELECT 1
         FROM transaction_details td
         JOIN products p ON td.id_produk = p.id_produk
         WHERE td.id_transaksi = $1 AND p.id_seller = $2
         LIMIT 1`,
        [id, req.user.id_user]
      );

      if (ownershipRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(403).json({ message: 'Anda tidak memiliki akses mengubah pesanan ini' });
      }

      if (status_transaksi === 'Dikirim' && (!nomor_resi || nomor_resi.trim() === '')) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          message: 'Nomor resi pengiriman wajib diisi saat mengubah status menjadi Dikirim',
        });
      }
    } else if (req.user.role === 'buyer') {
      if (currentTrx.id_buyer !== req.user.id_user) {
        await client.query('ROLLBACK');
        return res.status(403).json({ message: 'Anda tidak memiliki akses mengubah pesanan ini' });
      }

      const buyerAllowed =
        status_transaksi === 'Selesai' ||
        (status_transaksi === 'Dibatalkan' && currentTrx.status_transaksi === 'Menunggu Pembayaran');

      if (!buyerAllowed) {
        await client.query('ROLLBACK');
        return res.status(403).json({
          message:
            'Pembeli hanya dapat mengonfirmasi pesanan Selesai atau membatalkan pesanan yang masih Menunggu Pembayaran',
        });
      }
    }

    if (status_transaksi === 'Dibatalkan' && currentTrx.status_transaksi !== 'Dibatalkan') {
      const detailsRes = await client.query(
        'SELECT id_produk, jumlah FROM transaction_details WHERE id_transaksi = $1',
        [id]
      );

      for (const item of detailsRes.rows) {
        await client.query(
          `UPDATE products
           SET stok = stok + $1,
               status = 'Tersedia'
           WHERE id_produk = $2`,
          [item.jumlah, item.id_produk]
        );
      }
    }

    const finalResi = nomor_resi ? nomor_resi.trim() : currentTrx.nomor_resi;

    const updateRes = await client.query(
      `UPDATE transactions
       SET status_transaksi = $1,
           nomor_resi = $2
       WHERE id_transaksi = $3
       RETURNING *`,
      [status_transaksi, finalResi, id]
    );

    await client.query('COMMIT');

    res.json({
      message: `Status pesanan berhasil diubah menjadi ${status_transaksi}`,
      transaction: updateRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Gagal memperbarui status pesanan', error: err.message });
  } finally {
    client.release();
  }
};

module.exports = {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransactionStatus,
};