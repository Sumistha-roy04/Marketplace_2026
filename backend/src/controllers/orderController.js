import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Create order with price reconciliation from backend (authoritative pricing)
const createOrder = asyncHandler(async (req, res) => {
  const { items = [], totalAmount, shippingAddress, paymentMethod, preview } = req.body;

  if (!Array.isArray(items) || !items.length) {
    const error = new Error('Cannot create order with empty cart');
    error.status = 400;
    throw error;
  }

  // Reconcile items with authoritative product prices from database
  let itemTotal = 0;
  const reconciledItems = [];

  for (const item of items) {
    const qty = Number(item.quantity ?? item.qty ?? 1);
    let price = Number(item.price ?? 0);

    // Reject negative, fractional or absurd quantities and prices
    if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
      const error = new Error('Each item quantity must be a whole number between 1 and 100');
      error.status = 400;
      throw error;
    }
    if (!Number.isFinite(price) || price < 0) {
      const error = new Error('Item price must be a positive number');
      error.status = 400;
      throw error;
    }
    let validProductId = null;

    // Override with server price if product exists
    if (item.product) {
      try {
        const prod = await Product.findById(item.product);
        if (prod) {
          validProductId = prod._id;
          if (prod.price !== undefined) price = Number(prod.price);
        }
      } catch (e) {
        // Use client price as fallback on lookup error
      }
    }

    const reconciledItem = { 
      title: item.title,
      image: item.image,
      quantity: qty, 
      price 
    };
    
    if (validProductId) {
      reconciledItem.product = validProductId;
    }

    reconciledItems.push(reconciledItem);
    itemTotal += price * qty;
  }

  // Calculate fees and totals
  const deliveryFee = itemTotal === 0 ? 0 : itemTotal > 500 ? 0 : 49;
  const platformFee = itemTotal === 0 ? 0 : 20;
  const gst = Math.round(itemTotal * 0.05);
  const computedTotal = itemTotal + deliveryFee + platformFee + gst;

  const totals = { itemTotal, deliveryFee, platformFee, gst, totalAmount: computedTotal };

  // Return preview without persisting to database
  if (preview === true) {
    return res.status(200).json({
      success: true,
      message: 'Order preview computed',
      items: reconciledItems,
      totals,
    });
  }

  // Create and save order to database
  const orderNumber = `ORD-${Date.now()}`;
  const order = new Order({
    orderNumber,
    user: req.userId,
    items: reconciledItems,
    totalAmount: computedTotal,
    shippingAddress,
    paymentMethod,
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