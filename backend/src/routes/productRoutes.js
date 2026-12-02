import express from 'express';
import {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  getProductsBySeller,
  getSellerDashboard,
} from '../controllers/productController.js';
import { authMiddleware, optionalAuth } from '../middleware/auth.js';
import { upload } from '../config/cloudinary.js';

const router = express.Router();

// Public routes
router.get('/', optionalAuth, getAllProducts);
router.get('/dashboard', authMiddleware, getSellerDashboard);
router.get('/seller/:sellerId', getProductsBySeller);
router.get('/:id', optionalAuth, getProductById);

// Protected routes
router.post('/', authMiddleware, upload.array('photos', 10), createProduct);
router.put('/:id', authMiddleware, updateProduct);
router.delete('/:id', authMiddleware, deleteProduct);

export default router;
