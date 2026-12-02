// Admin panel: overview numbers and moderation of listings, users and orders.
// Every route here sits behind authMiddleware + requireAdmin.
import mongoose from 'mongoose';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const PRODUCT_STATUSES = ['active', 'inactive', 'sold', 'archived'];
const ORDER_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAGE_SIZE = 20;

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const paging = (query = {}) => {
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
  return { page, skip: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE };
};

const searchRegex = (search) => {
  const text = String(search ?? '').trim().slice(0, 100);
  return text ? new RegExp(escapeRegex(text), 'i') : null;
};

const requireObjectId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) fail('Invalid id');
};

// Turn [{ _id: 'active', count: 3 }, ...] into { active: 3, ... }
const countsByKey = (rows, keys) =>
  Object.fromEntries(keys.map((key) => [key, rows.find((r) => r._id === key)?.count ?? 0]));

export const getAdminStats = asyncHandler(async (req, res) => {
  const [users, productRows, orderRows, revenueRows] = await Promise.all([
    User.countDocuments(),
    Product.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { orderStatus: { $ne: 'cancelled' } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]),
  ]);

  const products = countsByKey(productRows, PRODUCT_STATUSES);
  const orders = countsByKey(orderRows, ORDER_STATUSES);
  res.json({
    success: true,
    stats: {
      users,
      products: { ...products, total: Object.values(products).reduce((a, b) => a + b, 0) },
      orders: { ...orders, total: Object.values(orders).reduce((a, b) => a + b, 0) },
      revenue: revenueRows[0]?.total ?? 0,
    },
  });
});

export const listAllProducts = asyncHandler(async (req, res) => {
  const { page, skip, limit } = paging(req.query);
  const filter = {};
  if (PRODUCT_STATUSES.includes(req.query.status)) filter.status = req.query.status;
  if (req.query.featured === 'true') filter.featured = true;
  const regex = searchRegex(req.query.search);
  if (regex) filter.title = regex;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .select('title price images category status featured views createdAt seller')
      .populate('seller', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    products: products.map((p) => ({
      id: String(p._id),
      title: p.title,
      price: p.price,
      image: p.images?.[0]?.url || '',
      category: p.category,
      status: p.status,
      featured: Boolean(p.featured),
      views: p.views || 0,
      createdAt: p.createdAt,
      seller: p.seller ? { id: String(p.seller._id), name: p.seller.name, email: p.seller.email } : null,
    })),
    page,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

// Hide, archive, restore or feature a listing
export const moderateProduct = asyncHandler(async (req, res) => {
  requireObjectId(req.params.id);
  const { status, featured } = req.body || {};
  const update = {};
  if (status !== undefined) {
    if (!PRODUCT_STATUSES.includes(status)) fail(`Status must be one of: ${PRODUCT_STATUSES.join(', ')}`);
    update.status = status;
  }
  if (featured !== undefined) {
    if (typeof featured !== 'boolean') fail('featured must be true or false');
    update.featured = featured;
  }
  if (Object.keys(update).length === 0) fail('Nothing to update');

  const product = await Product.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  if (!product) fail('Product not found', 404);
  res.json({ success: true, product: { id: String(product._id), status: product.status, featured: product.featured } });
});

export const listAllUsers = asyncHandler(async (req, res) => {
  const { page, skip, limit } = paging(req.query);
  const filter = {};
  const regex = searchRegex(req.query.search);
  if (regex) filter.$or = [{ name: regex }, { email: regex }];

  const [users, total] = await Promise.all([
    User.find(filter).select('name email role isActive createdAt').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    users: users.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive !== false,
      createdAt: u.createdAt,
    })),
    page,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

// Suspend or restore an account. Roles are only changed in the database.
export const setUserActive = asyncHandler(async (req, res) => {
  requireObjectId(req.params.id);
  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') fail('isActive must be true or false');
  if (req.params.id === req.userId) fail("You can't suspend your own account");

  const user = await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true }).select('name email role isActive');
  if (!user) fail('User not found', 404);
  res.json({ success: true, user: { id: String(user._id), isActive: user.isActive } });
});

export const listAllOrders = asyncHandler(async (req, res) => {
  const { page, skip, limit } = paging(req.query);
  const filter = {};
  if (ORDER_STATUSES.includes(req.query.status)) filter.orderStatus = req.query.status;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .select('orderNumber user items totalAmount orderStatus paymentStatus trackingNumber createdAt')
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    orders: orders.map((o) => ({
      id: String(o._id),
      orderNumber: o.orderNumber,
      buyer: o.user ? { name: o.user.name, email: o.user.email } : null,
      itemCount: (o.items || []).reduce((n, i) => n + (i.quantity || 0), 0),
      totalAmount: o.totalAmount,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      trackingNumber: o.trackingNumber || '',
      createdAt: o.createdAt,
    })),
    page,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

export { ORDER_STATUSES };
