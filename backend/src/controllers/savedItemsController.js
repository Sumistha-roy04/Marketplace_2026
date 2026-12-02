// Cart and wishlist saved on the user's account.
// The browser keeps a local copy for speed; these endpoints are the source of truth
// once the user is logged in, so the same cart shows up on every device.
import mongoose from 'mongoose';
import User from '../models/User.js';
import Product from '../models/Product.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const MAX_SAVED_ITEMS = 50;
const MAX_QTY = 100;
const PRODUCT_FIELDS = 'title price images location status stock';

const badRequest = (message) => {
  const error = new Error(message);
  error.status = 400;
  return error;
};

const isObjectId = (id) => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && /^[a-f\d]{24}$/i.test(id);

const clampQty = (qty) => {
  const n = Math.trunc(Number(qty));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, MAX_QTY);
};

// Turn whatever the client sent into a clean list of { productId, qty }.
// Ids that aren't real product ids (e.g. old sample data) are dropped, not rejected,
// so one stale item in a browser can't block the whole sync.
export const sanitizeCart = (raw) => {
  if (!Array.isArray(raw)) throw badRequest('items must be an array');
  const seen = new Map();
  for (const entry of raw) {
    const id = String(entry?.productId ?? entry?.id ?? '');
    if (!isObjectId(id)) continue;
    seen.set(id, clampQty(entry?.qty ?? 1));
  }
  return [...seen].slice(0, MAX_SAVED_ITEMS).map(([productId, qty]) => ({ productId, qty }));
};

export const sanitizeWishlist = (raw) => {
  if (!Array.isArray(raw)) throw badRequest('productIds must be an array');
  const ids = raw.map((v) => String(v?.id ?? v ?? '')).filter(isObjectId);
  return [...new Set(ids)].slice(0, MAX_SAVED_ITEMS);
};

// Combine the account's saved cart with a browser's cart after login.
// Taking the larger quantity (not the sum) means logging in twice doesn't double the cart.
export const mergeCarts = (saved, incoming) => {
  const merged = new Map(saved.map((i) => [String(i.productId), i.qty]));
  for (const { productId, qty } of incoming) {
    merged.set(productId, Math.max(merged.get(productId) ?? 0, qty));
  }
  return [...merged].slice(0, MAX_SAVED_ITEMS).map(([productId, qty]) => ({ productId, qty }));
};

export const mergeWishlists = (saved, incoming) =>
  [...new Set([...saved.map(String), ...incoming])].slice(0, MAX_SAVED_ITEMS);

// Keep only products that still exist and can be bought
const activeIds = async (ids) => {
  if (ids.length === 0) return new Set();
  const found = await Product.find({ _id: { $in: ids }, status: 'active' }).select('_id');
  return new Set(found.map((p) => String(p._id)));
};

const toClientProduct = (product) => ({
  id: String(product._id),
  title: product.title,
  price: product.price,
  image: product.images?.[0]?.url || '',
  location: product.location || '',
  status: product.status,
  stock: product.stock,
});

const formatCart = (user) => ({
  success: true,
  items: (user?.cart || [])
    .filter((entry) => entry.product && typeof entry.product === 'object' && entry.product.title)
    .map((entry) => ({ ...toClientProduct(entry.product), qty: entry.qty })),
});

const formatWishlist = (user) => ({
  success: true,
  items: (user?.wishlist || [])
    .filter((product) => product && typeof product === 'object' && product.title)
    .map(toClientProduct),
});

const saveCart = async (userId, items) => {
  const valid = await activeIds(items.map((i) => i.productId));
  const cart = items.filter((i) => valid.has(i.productId)).map((i) => ({ product: i.productId, qty: i.qty }));
  const user = await User.findByIdAndUpdate(userId, { cart }, { new: true, runValidators: true })
    .select('cart')
    .populate('cart.product', PRODUCT_FIELDS);
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });
  return user;
};

const saveWishlist = async (userId, ids) => {
  const valid = await activeIds(ids);
  const wishlist = ids.filter((id) => valid.has(id));
  const user = await User.findByIdAndUpdate(userId, { wishlist }, { new: true, runValidators: true })
    .select('wishlist')
    .populate('wishlist', PRODUCT_FIELDS);
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });
  return user;
};

export const getCart = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).select('cart').populate('cart.product', PRODUCT_FIELDS);
  res.json(formatCart(user));
});

// Replace the whole cart (the client sends its full list after every change)
export const replaceCart = asyncHandler(async (req, res) => {
  const items = sanitizeCart(req.body?.items);
  res.json(formatCart(await saveCart(req.userId, items)));
});

// After login: fold the browser's cart into the saved one
export const mergeCart = asyncHandler(async (req, res) => {
  const incoming = sanitizeCart(req.body?.items);
  const current = await User.findById(req.userId).select('cart').lean();
  const saved = (current?.cart || []).map((i) => ({ productId: String(i.product), qty: i.qty }));
  res.json(formatCart(await saveCart(req.userId, mergeCarts(saved, incoming))));
});

export const getWishlist = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).select('wishlist').populate('wishlist', PRODUCT_FIELDS);
  res.json(formatWishlist(user));
});

export const replaceWishlist = asyncHandler(async (req, res) => {
  const ids = sanitizeWishlist(req.body?.productIds);
  res.json(formatWishlist(await saveWishlist(req.userId, ids)));
});

export const mergeWishlist = asyncHandler(async (req, res) => {
  const incoming = sanitizeWishlist(req.body?.productIds);
  const current = await User.findById(req.userId).select('wishlist').lean();
  res.json(formatWishlist(await saveWishlist(req.userId, mergeWishlists(current?.wishlist || [], incoming))));
});
