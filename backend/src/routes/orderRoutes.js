import express from 'express';
import {
  createOrder,
  getUserOrders,
  getOrderById,
  updateOrderStatus,
  getAllOrders,
} from '../controllers/orderController.js';
import { authMiddleware, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// Preview never saves an order, whatever the request body says
const forcePreview = (req, res, next) => {
  req.body = { ...req.body, preview: true };
  next();
};

// Admin routes (declared before '/:id' so 'admin' is not read as an id)
router.get('/admin/all', authMiddleware, requireAdmin, getAllOrders);
router.put('/:id', authMiddleware, requireAdmin, updateOrderStatus);

// Logged-in users: only ever see their own orders
router.post('/', authMiddleware, createOrder);
router.post('/preview', authMiddleware, forcePreview, createOrder);
router.get('/', authMiddleware, getUserOrders);
router.get('/:id', authMiddleware, getOrderById);

export default router;
