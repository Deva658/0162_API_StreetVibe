const express = require('express');
const router = express.Router();
const {
  register,
  login,
  refreshAccessToken,
  getProfile,
  updateProfile,
  logout,
} = require('../controllers/authController');
const verifyToken = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
router.post('/refresh', refreshAccessToken);
router.get('/profile', verifyToken, getProfile);
router.put('/profile', verifyToken, updateProfile);
router.post('/logout', verifyToken, logout);

module.exports = router;