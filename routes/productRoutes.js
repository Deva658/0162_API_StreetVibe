const express = require('express');
const router = express.Router();
const { getCategories, getAllProducts, createProduct } = require('../controllers/productController');
const verifyToken = require('../middleware/authMiddleware');

router.get('/categories', getCategories);
router.get('/', getAllProducts);
router.post('/', verifyToken, createProduct);

module.exports = router;