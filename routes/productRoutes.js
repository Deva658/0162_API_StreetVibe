const express = require('express');
const router = express.Router();
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const verifyToken = require('../middleware/authMiddleware');
const uploadProductImage = require('../middleware/uploadMiddleware');

router.get('/categories', getCategories);
router.post('/categories', verifyToken, createCategory);
router.put('/categories/:id', verifyToken, updateCategory);
router.delete('/categories/:id', verifyToken, deleteCategory);

router.get('/', getAllProducts);
router.get('/:id', getProductById);
router.post('/', verifyToken, uploadProductImage.single('gambar'), createProduct);
router.put('/:id', verifyToken, uploadProductImage.single('gambar'), updateProduct);
router.delete('/:id', verifyToken, deleteProduct);

module.exports = router;