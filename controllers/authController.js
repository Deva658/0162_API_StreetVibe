const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const ACCESS_SECRET = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_NAME_REGEX = /^[\p{L}][\p{L}\s.'-]*$/u;
const MIN_NAME_LENGTH = 3;

const validateFullName = (value) => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed) {
    return 'Nama lengkap wajib diisi';
  }
  if (!VALID_NAME_REGEX.test(trimmed)) {
    return 'Nama lengkap hanya boleh berisi huruf (tanpa angka atau simbol)';
  }
  if (trimmed.length < MIN_NAME_LENGTH) {
    return `Nama lengkap minimal ${MIN_NAME_LENGTH} karakter`;
  }
  return null;
};

const generateAccessToken = (user) => {
  return jwt.sign(
    { id_user: user.id_user, role: user.role },
    ACCESS_SECRET,
    { expiresIn: '1h' }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { id_user: user.id_user, role: user.role },
    REFRESH_SECRET,
    { expiresIn: '7d' }
  );
};

const register = async (req, res) => {
  const { nama, email, password, no_hp, alamat, role } = req.body;

  if (!nama || !email || !password || !no_hp || !alamat) {
    return res.status(400).json({ message: 'Nama, email, password, nomor telepon, dan alamat wajib diisi' });
  }

  const nameErr = validateFullName(nama);
  if (nameErr) {
    return res.status(400).json({ message: nameErr });
  }

  if (!EMAIL_REGEX.test(String(email).trim())) {
    return res.status(400).json({ message: 'Format alamat email tidak valid' });
  }

  if (String(password).length < 8) {
    return res.status(400).json({ message: 'Kata sandi minimal harus 8 karakter' });
  }

  const normalizedRole =
    role && String(role).toLowerCase() === 'seller' ? 'seller' : 'buyer';

  try {
    const hashedPassword = await bcrypt.hash(String(password), 10);
    const result = await pool.query(
      `INSERT INTO users (nama, email, password, no_telp, alamat, role)
       VALUES ($1, $2, $3, $4, $5, INITCAP($6))
       RETURNING id_user, nama, email, no_telp AS no_hp, alamat, LOWER(role) AS role`,
      [
        nama.trim(),
        String(email).trim().toLowerCase(),
        hashedPassword,
        no_hp,
        alamat,
        normalizedRole,
      ]
    );

    res.status(201).json({
      message: 'Registrasi berhasil',
      user: result.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ message: 'Email sudah terdaftar' });
    }
    res.status(500).json({ message: 'Terjadi kesalahan server', error: err.message });
  }
};

const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email dan password wajib diisi' });
  }

  try {
    const result = await pool.query(
      'SELECT id_user, nama, email, no_telp AS no_hp, alamat, LOWER(role) AS role, password FROM users WHERE LOWER(email) = LOWER($1)',
      [String(email).trim()]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Email atau password salah' });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Email atau password salah' });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    await pool.query(
      'UPDATE users SET refresh_token = $1 WHERE id_user = $2',
      [refreshToken, user.id_user]
    );

    res.json({
      message: 'Login berhasil',
      accessToken,
      refreshToken,
      token: accessToken,
      user: {
        id_user: user.id_user,
        nama: user.nama,
        email: user.email,
        no_hp: user.no_hp,
        alamat: user.alamat,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Terjadi kesalahan server', error: err.message });
  }
};

const refreshAccessToken = async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({ message: 'Refresh token wajib disertakan' });
  }

  try {
    const decoded = jwt.verify(refreshToken, REFRESH_SECRET);
    const result = await pool.query(
      'SELECT id_user, LOWER(role) AS role, refresh_token FROM users WHERE id_user = $1',
      [decoded.id_user]
    );

    if (result.rows.length === 0 || result.rows[0].refresh_token !== refreshToken) {
      return res.status(403).json({ message: 'Refresh token tidak valid atau sudah dicabut' });
    }

    const newAccessToken = generateAccessToken(result.rows[0]);

    res.json({
      message: 'Access token berhasil diperbarui',
      accessToken: newAccessToken,
      token: newAccessToken,
    });
  } catch (err) {
    return res.status(403).json({ message: 'Refresh token kedaluwarsa atau tidak valid' });
  }
};

const getProfile = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id_user, nama, email, no_telp AS no_hp, alamat, LOWER(role) AS role FROM users WHERE id_user = $1',
      [req.user.id_user]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Terjadi kesalahan server', error: err.message });
  }
};

const updateProfile = async (req, res) => {
  const { nama, no_hp, alamat, role } = req.body;

  if (nama !== undefined) {
    const nameErr = validateFullName(nama);
    if (nameErr) {
      return res.status(400).json({ message: nameErr });
    }
  }

  let nextRole = null;
  if (role !== undefined) {
    const normalized = String(role).toLowerCase();
    if (!['buyer', 'seller'].includes(normalized)) {
      return res.status(400).json({ message: 'Role harus bernilai buyer atau seller' });
    }
    nextRole = normalized;
  }

  try {
    const result = await pool.query(
      `UPDATE users
       SET nama = COALESCE($1, nama),
           no_telp = COALESCE(NULLIF($2, ''), no_telp),
           alamat = COALESCE(NULLIF($3, ''), alamat),
           role = COALESCE(INITCAP($4), role)
       WHERE id_user = $5
       RETURNING id_user, nama, email, no_telp AS no_hp, alamat, LOWER(role) AS role`,
      [
        nama !== undefined ? nama.trim() : null,
        no_hp ?? null,
        alamat ?? null,
        nextRole,
        req.user.id_user,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }

    const updatedUser = result.rows[0];
    const responsePayload = {
      message: 'Profil berhasil diperbarui',
      user: updatedUser,
    };

    if (nextRole && nextRole !== req.user.role) {
      const accessToken = generateAccessToken(updatedUser);
      const refreshToken = generateRefreshToken(updatedUser);
      await pool.query(
        'UPDATE users SET refresh_token = $1 WHERE id_user = $2',
        [refreshToken, updatedUser.id_user]
      );
      responsePayload.accessToken = accessToken;
      responsePayload.refreshToken = refreshToken;
    }

    res.json(responsePayload);
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui profil', error: err.message });
  }
};

const logout = async (req, res) => {
  try {
    await pool.query(
      'UPDATE users SET refresh_token = NULL WHERE id_user = $1',
      [req.user.id_user]
    );
    res.json({ message: 'Logout berhasil' });
  } catch (err) {
    res.status(500).json({ message: 'Gagal melakukan logout', error: err.message });
  }
};

const searchSellers = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT nama, alamat FROM users WHERE role = 'Seller' AND nama ILIKE $1 ORDER BY nama LIMIT 20",
      [`%${String(req.query.search || '').trim()}%`]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mencari penjual', error: err.message });
  }
};

const deleteAccount = async (req, res) => {
  const id = req.user.id_user;
  const MILIK = '(o.id_buyer = $1 OR o.id_product IN (SELECT id_product FROM products WHERE id_seller = $1))';
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const aktif = await client.query(
      `SELECT 1 FROM orders o WHERE ${MILIK} AND o.order_status <> 'Dibatalkan' LIMIT 1`, [id]);
    if (aktif.rowCount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Akun dengan riwayat transaksi tidak dapat dihapus' });
    }
    await client.query(`DELETE FROM orders o WHERE ${MILIK}`, [id]);
    await client.query('DELETE FROM products WHERE id_seller = $1', [id]);
    await client.query('DELETE FROM users WHERE id_user = $1', [id]);
    await client.query('COMMIT');
    res.json({ message: 'Akun berhasil dihapus' });
  } catch (err) {
    if (client) await client.query('ROLLBACK');
    res.status(500).json({ message: 'Gagal menghapus akun', error: err.message });
  } finally {
    if (client) client.release();
  }
};

module.exports = {
  searchSellers,
  deleteAccount,
  register,
  login,
  refreshAccessToken,
  getProfile,
  updateProfile,
  logout,
};