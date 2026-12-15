const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const ACCESS_SECRET = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;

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

  if (!nama || !email || !password) {
    return res.status(400).json({ message: 'Nama, email, dan password wajib diisi' });
  }

  const userRole = role === 'seller' ? 'seller' : 'buyer';

  try {
    const hashedPassword = await bcrypt.hash(String(password), 10);
    const result = await pool.query(
      `INSERT INTO users (nama, email, password, no_hp, alamat, role)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id_user, nama, email, no_hp, alamat, role`,
      [nama, email, hashedPassword, no_hp || null, alamat || null, userRole]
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
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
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
      'SELECT id_user, role, refresh_token FROM users WHERE id_user = $1',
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
      'SELECT id_user, nama, email, no_hp, alamat, role FROM users WHERE id_user = $1',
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
  const { nama, no_hp, alamat } = req.body;

  if (!nama || nama.trim() === '') {
    return res.status(400).json({ message: 'Nama tidak boleh kosong' });
  }

  try {
    const result = await pool.query(
      `UPDATE users
       SET nama = $1,
           no_hp = COALESCE($2, no_hp),
           alamat = COALESCE($3, alamat)
       WHERE id_user = $4
       RETURNING id_user, nama, email, no_hp, alamat, role`,
      [nama.trim(), no_hp ?? null, alamat ?? null, req.user.id_user]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }

    res.json({
      message: 'Profil berhasil diperbarui',
      user: result.rows[0],
    });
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

module.exports = {
  register,
  login,
  refreshAccessToken,
  getProfile,
  updateProfile,
  logout,
};