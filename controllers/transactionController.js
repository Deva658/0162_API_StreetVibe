const pool = require('../config/db');

const createTransaction = async (req, res) => {
  if (req.user.role !== 'buyer') {
    return res.status(403).json({ message: 'Hanya akun buyer yang dapat melakukan checkout' });
  }

  const { metode_pembayaran, items } = req.body;

  if (!metode_pembayaran || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      message: 'Metode pembayaran dan daftar item belanja wajib diisi',
    });
  }

 