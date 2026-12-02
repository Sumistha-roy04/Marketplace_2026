// Online payments with Razorpay (test mode in this project).
//
// Flow:
// 1. POST /api/payments/razorpay/order  prices the cart on the server, creates a Razorpay order
//    for that exact amount and saves our Order as "pending".
// 2. The browser opens Razorpay Checkout with that order id.
// 3. POST /api/payments/razorpay/verify  checks Razorpay's HMAC signature before marking the
//    order paid. The browser's word alone is never trusted.
// 4. POST /api/payments/razorpay/webhook (optional) does the same from Razorpay's side,
//    in case the buyer closes the tab right after paying.
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { priceItems } from './orderController.js';

const RAZORPAY_API = 'https://api.razorpay.com/v1';

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

const keys = () => ({
  keyId: process.env.RAZORPAY_KEY_ID || '',
  keySecret: process.env.RAZORPAY_KEY_SECRET || '',
  webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
});

export const paymentsEnabled = () => {
  const { keyId, keySecret } = keys();
  return Boolean(keyId && keySecret);
};

// Constant-time comparison of two hex signatures
const safeEqual = (a, b) => {
  const left = Buffer.from(String(a ?? ''), 'utf8');
  const right = Buffer.from(String(b ?? ''), 'utf8');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

// Razorpay signs "<order_id>|<payment_id>" with the key secret
export const isValidPaymentSignature = ({ razorpayOrderId, razorpayPaymentId, signature }, secret) =>
  Boolean(secret && razorpayOrderId && razorpayPaymentId) &&
  safeEqual(hmac(secret, `${razorpayOrderId}|${razorpayPaymentId}`), signature);

// Webhooks sign the raw request body with the webhook secret
export const isValidWebhookSignature = (rawBody, signature, secret) =>
  Boolean(secret && rawBody) && safeEqual(hmac(secret, rawBody), signature);

const createRazorpayOrder = async ({ amountPaise, receipt, notes }) => {
  const { keyId, keySecret } = keys();
  const res = await fetch(`${RAZORPAY_API}/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt, notes }),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) {
    console.error('[Razorpay] Order creation failed:', res.status, data?.error?.description);
    fail('Payment service is unavailable. Please try again.', 502);
  }
  return data;
};

// Mark an order paid exactly once and take the sold items out of stock.
// Returns the updated order, or null if it was already paid.
export const markOrderPaid = async (razorpayOrderId, razorpayPaymentId) => {
  const order = await Order.findOneAndUpdate(
    { razorpayOrderId, paymentStatus: { $ne: 'completed' } },
    {
      $set: {
        paymentStatus: 'completed',
        orderStatus: 'processing',
        razorpayPaymentId,
        paidAt: new Date(),
      },
    },
    { new: true }
  );
  if (!order) return null;

  const productIds = [];
  for (const item of order.items || []) {
    if (!item.product) continue;
    productIds.push(item.product);
    await Product.updateOne({ _id: item.product, stock: { $gte: item.quantity } }, { $inc: { stock: -item.quantity } });
  }
  if (productIds.length) {
    await Product.updateMany({ _id: { $in: productIds }, stock: { $lte: 0 } }, { $set: { status: 'sold' } });
  }
  return order;
};

// Tells the checkout page whether online payment is switched on (never exposes the secret)
export const getPaymentConfig = (req, res) => {
  res.json({ success: true, enabled: paymentsEnabled(), keyId: paymentsEnabled() ? keys().keyId : null, testMode: keys().keyId.startsWith('rzp_test_') });
};

export const createPaymentOrder = asyncHandler(async (req, res) => {
  if (!paymentsEnabled()) fail('Online payments are not set up', 503);
  const { items = [], shippingAddress } = req.body || {};
  const { items: pricedItems, totals } = await priceItems(items, { strict: true });

  const amountPaise = Math.round(totals.totalAmount * 100);
  if (amountPaise < 100) fail('Order total must be at least ₹1');

  const orderNumber = `ORD-${Date.now()}-${crypto.randomInt(1000, 9999)}`;
  const rzpOrder = await createRazorpayOrder({ amountPaise, receipt: orderNumber, notes: { orderNumber } });

  const order = await Order.create({
    orderNumber,
    user: req.userId,
    items: pricedItems,
    totalAmount: totals.totalAmount,
    shippingAddress,
    paymentMethod: 'razorpay',
    paymentStatus: 'pending',
    razorpayOrderId: rzpOrder.id,
  });

  res.status(201).json({
    success: true,
    orderId: String(order._id),
    orderNumber,
    totals,
    razorpay: { keyId: keys().keyId, orderId: rzpOrder.id, amount: rzpOrder.amount, currency: rzpOrder.currency },
  });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body || {};
  if (!mongoose.Types.ObjectId.isValid(String(orderId ?? ''))) fail('Invalid order id');

  const order = await Order.findById(orderId);
  if (!order || String(order.user) !== req.userId) fail('Order not found', 404);
  if (!order.razorpayOrderId || order.razorpayOrderId !== razorpayOrderId) fail('Payment does not match this order');

  const valid = isValidPaymentSignature(
    { razorpayOrderId, razorpayPaymentId, signature: razorpaySignature },
    keys().keySecret
  );
  if (!valid) {
    await Order.updateOne({ _id: order._id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed' } });
    fail('Payment could not be verified', 400);
  }

  // Already paid (e.g. the webhook got there first) is still a success
  await markOrderPaid(razorpayOrderId, razorpayPaymentId);
  res.json({ success: true, orderId: String(order._id), paymentStatus: 'completed' });
});

// Buyer closed the payment window: cancel the unpaid order so it doesn't linger
export const cancelPayment = asyncHandler(async (req, res) => {
  const { orderId } = req.body || {};
  if (!mongoose.Types.ObjectId.isValid(String(orderId ?? ''))) fail('Invalid order id');
  const result = await Order.updateOne(
    { _id: orderId, user: req.userId, paymentStatus: 'pending', paymentMethod: 'razorpay' },
    { $set: { paymentStatus: 'failed', orderStatus: 'cancelled' } }
  );
  res.json({ success: true, cancelled: result.modifiedCount === 1 });
});

// Razorpay → server. Mounted with express.raw so the signature is checked on the exact bytes sent.
export const razorpayWebhook = asyncHandler(async (req, res) => {
  const { webhookSecret } = keys();
  const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
  if (!isValidWebhookSignature(raw, req.get('x-razorpay-signature'), webhookSecret)) fail('Invalid signature', 400);

  const event = JSON.parse(raw);
  const payment = event?.payload?.payment?.entity;
  if (payment?.order_id) {
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      await markOrderPaid(payment.order_id, payment.id);
    } else if (event.event === 'payment.failed') {
      await Order.updateOne({ razorpayOrderId: payment.order_id, paymentStatus: 'pending' }, { $set: { paymentStatus: 'failed' } });
    }
  }
  res.json({ success: true });
});
