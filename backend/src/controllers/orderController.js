import Order from '../models/order.js';
import Product from '../models/Product.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Process new orders with order generation and transaction recording
const createOrder = asyncHandler(async (req, res) => {
  const { items = [], totalAmount, shippingAddress, paymentMethod } = req.body;

  // Compute totals from items and platform rules so backend stays authoritative
  // Reconcile items with authoritative product prices from DB when possible
  let itemTotal = 0;
  const reconciledItems = [];

  for (const it of items) {
    const qty = Number(it.quantity ?? it.qty ?? 1);
    let price = Number(it.price ?? 0);

    if (it.product) {
      try {
        const prod = await Product.findById(it.product);
        if (prod && prod.price !== undefined && prod.price !== null) {
          price = Number(prod.price);
        }
      } catch (e) {
        // ignore lookup errors and fallback to client price
      }
    }

    reconciledItems.push({ product: it.product, quantity: qty, price });
    itemTotal += price * qty;
  }

  // Use reconciledItems for the order stored in DB
  items.length = 0;
  items.push(...reconciledItems);

  const deliveryFee = itemTotal === 0 ? 0 : itemTotal > 500 ? 0 : 49;
  const platformFee = itemTotal === 0 ? 0 : 20;
  const gst = Math.round(itemTotal * 0.05);

  const computedTotal = itemTotal + deliveryFee + platformFee + gst;

  const orderNumber = `ORD-${Date.now()}`;

  const order = new Order({
    orderNumber,
    user: req.userId,
    items,
    totalAmount: computedTotal,
    shippingAddress,
    paymentMethod,
  });

  // If this is a preview request, do not persist — return computed totals and reconciled items
  const isPreview = req.path === '/preview' || req.body?.preview === true;

  if (isPreview) {
    return res.status(200).json({
      message: 'Preview computed',
      items,
      totals: { itemTotal, deliveryFee, platformFee, gst, totalAmount: computedTotal },
    });
  }

  await order.save();

  res.status(201).json({
    message: 'Order created successfully',
    order,
    totals: { itemTotal, deliveryFee, platformFee, gst, totalAmount: computedTotal },
  });
});

// Fetch all orders placed by the authenticated user with product details
const getUserOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.userId })
    .populate('items.product')
    .sort({ createdAt: -1 });

  res.status(200).json({ orders });
});

// Retrieve specific order details with ownership verification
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

  res.status(200).json({ order });
});

// Update order status and tracking information for shipment management
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { orderStatus, trackingNumber } = req.body;

  const order = await Order.findByIdAndUpdate(
    req.params.id,
    { orderStatus, trackingNumber, updatedAt: Date.now() },
    { new: true }
  );

  if (!order) {
    const error = new Error('Order not found');
    error.status = 404;
    throw error;
  }

  res.status(200).json({
    message: 'Order updated successfully',
    order,
  });
});

// Retrieve all orders across platform with user and product information (admin)
const getAllOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find()
    .populate('user', 'name email phone')
    .populate('items.product')
    .sort({ createdAt: -1 });

  res.status(200).json({ orders });
});
export{createOrder, getUserOrders, getOrderById, updateOrderStatus, getAllOrders};