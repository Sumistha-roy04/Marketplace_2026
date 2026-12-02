import express from 'express';
import { registerUser, loginUser, getUserProfile, updateUserProfile, getAllUsers, addAddress, getAddresses, updateAddress, deleteAddress, setDefaultAddress } from '../controllers/userController.js';
import { getCart, replaceCart, mergeCart, getWishlist, replaceWishlist, mergeWishlist } from '../controllers/savedItemsController.js';
import { authMiddleware, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/register', registerUser);
router.post('/login', loginUser);

// Protected routes
router.get('/profile', authMiddleware, getUserProfile);
router.put('/profile', authMiddleware, updateUserProfile);

// Address routes
router.post('/addresses', authMiddleware, addAddress);
router.get('/addresses', authMiddleware, getAddresses);
router.put('/addresses/:addressId', authMiddleware, updateAddress);
router.delete('/addresses/:addressId', authMiddleware, deleteAddress);
router.patch('/addresses/:addressId/default', authMiddleware, setDefaultAddress);

// Cart and wishlist saved on the account
router.get('/cart', authMiddleware, getCart);
router.put('/cart', authMiddleware, replaceCart);
router.post('/cart/merge', authMiddleware, mergeCart);
router.get('/wishlist', authMiddleware, getWishlist);
router.put('/wishlist', authMiddleware, replaceWishlist);
router.post('/wishlist/merge', authMiddleware, mergeWishlist);

// Admin routes
router.get('/', authMiddleware, requireAdmin, getAllUsers);

export default router;
