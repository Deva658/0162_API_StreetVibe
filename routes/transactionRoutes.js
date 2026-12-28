const express = require('express');
const router = express.Router();
const {
  createTransaction,
  getTransactions,
  getTransactionById,
  updateTransactionStatus,
  deleteTransaction,
} = require('../controllers/transactionController');
const verifyToken = require('../middleware/authMiddleware');

router.post('/', verifyToken, createTransaction);
router.get('/', verifyToken, getTransactions);
router.get('/:id', verifyToken, getTransactionById);
router.put('/:id/status', verifyToken, updateTransactionStatus);
router.delete('/:id', verifyToken, deleteTransaction);

module.exports = router;