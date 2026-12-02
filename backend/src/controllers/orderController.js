import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const badRequest = (message) => {
  const error = new Error(message);
  error.status = 400;
  return error;
};

// Price a cart on the server. The database price always wins over what the client sent.
// strict: every item must be a real, active product with enough stock (used for online payments,
// so nobody can pay for an item at a price they made up).
export const priceItems = async (items, { strict = false } = {}) => {
  if (!Array.isArray(items) || !items.length) throw badRequest('Cannot create order with empty cart');
  if (items.length > 50) throw badRequest('Too many items in one order');

  let itemTotal = 0;
  const reconciledItems = [];

  for (const item of items) {
    const qty = Number(item.quantity ?? item.qty ?? 1);
    let price = Number(item.price ?? 0);

    // Reject negative, fractional or absurd quantities and prices
    if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
      throw badRequest('Each item quantity must be a whole number between 1 and 100');
    }
    if (!Number.isFinite(price) || price < 0) throw badRequest('Item price must be a positive number');

    let product = null;
    if (item.product) {
      try {
        product = await Product.findById(item.product);
      } catch {
        product = null;
      }
    }

    if (strict) {
      if (!product || product.status !== 'active') throw badRequest(`"${item.title || 'An item'}" is no longer available`);
      if (Number.isFinite(product.stock) && product.stock < qty) throw badRequest(`Only ${product.stock} left of "${product.title}"`);
    }

    if (product?.price !== undefined) price = Number(product.price);
    const reconciledItem = {
      title: product?.title ?? item.title,
      image: product?.images?.[0]?.url ?? item.image,
      quantity: qty,
      price,
    };
    if (product) reconciledItem.product = product._id;

    reconciledItems.push(reconciledItem);
    itemTotal += price * qty;
  }

  const deliveryFee = itemTotal === 0 ? 0 : itemTotal > 500 ? 0 : 49;
  const platformFee = itemTotal === 0 ? 0 : 20;
  const gst = Math.round(itemTotal * 0.05);
  const totalAmount = itemTotal + deliveryFee + platformFee + gst;

  return { items: reconciledItems, totals: { itemTotal, deliveryFee, platformFee, gst, totalAmount } };
};

// Create order with price reconciliation from backend (authoritative pricing)
const createOrder = asyncHandler(async (req, res) => {
  const { items = [], shippingAddress, paymentMethod, preview } = req.body;
  const { items: reconciledItems, totals } = await priceItems(items);

  // Return preview without persisting to database
  if (preview === true) {
    return res.status(200).json({
      success: true,
      message: 'Order preview computed',
      items: reconciledItems,
      totals,
    });
  }

  const order = new Order({
    orderNumber: `ORD-${Date.now()}`,
    user: req.userId,
    items: reconciledItems,
    totalAmount: totals.totalAmount,
    shippingAddress,
    paymentMethod: paymentMethod === 'razorpay' ? 'cod' : paymentMethod,
  });

  await order.save();

  res.status(201).json({
    success: true,
    message: 'Order created successfully',
    order,
    totals,
  });
});

// Fetch user's orders
const getUserOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.userId })
    .populate('items.product')
    .sort({ createdAt: -1 });
  res.status(200).json({ success: true, orders });
});

// Fetch single order with authorization check
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('items.product');
  if (!order) {
    const error = new Error('Order not found');
    error.status = 404;
    throw error;
  }

  if (order.user.toString() !== req.userId) {
    const error = new Error('Unauthorized to access this order');
    error.status = 403;
    throw error;
  }

  res.status(200).json({ success: true, order });
});

// Update order status and tracking
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { orderStatus, trackingNumber } = req.body;
  const update = {};
  if (orderStatus !== undefined) update.orderStatus = orderStatus;
  if (trackingNumber !== undefined) update.trackingNumber = String(trackingNumber).trim().slice(0, 60);

  const order = await Order.findByIdAndUpdate(
    req.params.id,
    update,
    { new: true, runValidators: true }
  );

  if (!order) {
    const error = new Error('Order not found');
    error.status = 404;
    throw error;
  }

  res.status(200).json({
    success: true,
    message: 'Order updated successfully',
    order,
  });
});

// Fetch all orders (admin)
const getAllOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find()
    .populate('user', 'name email phone')
    .populate('items.product')
    .sort({ createdAt: -1 });
  res.status(200).json({ success: true, orders });
});

export { createOrder, getUserOrders, getOrderById, updateOrderStatus, getAllOrders };