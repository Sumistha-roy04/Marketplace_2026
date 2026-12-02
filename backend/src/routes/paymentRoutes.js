import express from 'express';
import { getPaymentConfig, createPaymentOrder, verifyPayment, cancelPayment } from '../controllers/paymentController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

router.get('/config', getPaymentConfig);
router.post('/razorpay/order', authMiddleware, createPaymentOrder);
router.post('/razorpay/verify', authMiddleware, verifyPayment);
router.post('/razorpay/cancel', authMiddleware, cancelPayment);

export default router;
