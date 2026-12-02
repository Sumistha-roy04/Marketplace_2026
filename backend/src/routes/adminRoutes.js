import express from 'express';
import {
  getAdminStats,
  listAllProducts,
  moderateProduct,
  listAllUsers,
  setUserActive,
  listAllOrders,
} from '../controllers/adminController.js';
import { authMiddleware, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// Every admin route needs a logged-in admin
router.use(authMiddleware, requireAdmin);

router.get('/stats', getAdminStats);
router.get('/products', listAllProducts);
router.patch('/products/:id', moderateProduct);
router.get('/users', listAllUsers);
router.patch('/users/:id', setUserActive);
router.get('/orders', listAllOrders);

export default router;
