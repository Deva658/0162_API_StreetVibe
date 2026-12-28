const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
require('dotenv').config();
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET belum diatur di file .env');
  process.exit(1);
}
require('./config/db');

const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const transactionRoutes = require('./routes/transactionRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
  res.json({ message: 'StreetVibe REST API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/transactions', transactionRoutes);

// Error handler Multer & error umum (letakkan setelah semua route)
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        message: 'Ukuran gambar maksimal 2 MB',
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        message: 'Field file unggahan tidak sesuai',
      });
    }
    return res.status(400).json({
      message: `Gagal mengunggah file: ${err.message}`,
    });
  }

  if (err) {
    const isFileFilterError =
      typeof err.message === 'string' &&
      /(format|tipe|ekstensi|jpg|jpeg|png|webp|gambar|file)/i.test(err.message);
    const statusCode = err.status || err.statusCode || (isFileFilterError ? 400 : 500);
    return res.status(statusCode).json({
      message: err.message || 'Terjadi kesalahan pada server',
    });
  }

  next();
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});