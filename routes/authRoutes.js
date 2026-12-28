const express = require('express');
const router = express.Router();
const {
  register,
  login,
  refreshAccessToken,
  getProfile,
  updateProfile,
  logout,
  searchSellers,
  deleteAccount,
} = require('../controllers/authController');
const verifyToken = require('../middleware/authMiddleware');

router.post('/register', register);
router.post('/login', login);
router.post('/refresh', refreshAccessToken);
router.get('/profile', verifyToken, getProfile);
router.put('/profile', verifyToken, updateProfile);
router.post('/logout', verifyToken, logout);
router.get('/sellers', verifyToken, searchSellers);
router.delete('/profile', verifyToken, deleteAccount);

module.exports = router;