const pool = require('../config/db');

const createTransaction = async (req, res) => {
  if (req.user.role !== 'buyer') {
    return res.status(403).json({ message: 'Hanya akun buyer yang dapat melakukan checkout' });
  }

