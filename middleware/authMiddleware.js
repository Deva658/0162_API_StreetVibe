const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : null;

  if (!token) {
    return res.status(401).json({
      message: 'Token tidak ditemukan. Silakan login terlebih dahulu.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // berisi { id_user, role }
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        message: 'Token sudah kedaluwarsa. Silakan refresh token atau login ulang.',
      });
    }

    return res.status(403).json({
      message: 'Token tidak valid.',
    });
  }
};

module.exports = verifyToken; // sesuaikan pola export (default / { verifyToken }) dengan file aslimu