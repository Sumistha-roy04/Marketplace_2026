import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const LISTING_IMAGE_PLACEHOLDER = 'https://placehold.co/800x600?text=No+photo';

// Format time difference since creation
const formatListingTime = (createdAt) => {
  if (!createdAt) return 'Just now';
  const diffMs = Date.now() - new Date(createdAt).getTime();
  const minutes = Math.max(1, Math.round(diffMs / 60000));

  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
};

// Normalize image objects to consistent format
const normalizeImages = (images = [], title = '') => {
  const list = Array.isArray(images) ? images : [];
  return list
    .map((item) => {
      if (typeof item === 'string') return { url: item, altText: title };
      if (item?.url) return { url: item.url, altText: item.altText || title };
      return null;
    })
    .filter(Boolean);
};

// Transform raw product data to client-friendly format
const normalizeProduct = (product) => {
  const plain = product?.toObject?.() ?? product;
  const photos = Array.isArray(plain?.images)
    ? plain.images.map(img => img?.url).filter(Boolean)
    : [];

  return {
    ...plain,
    id: String(plain?._id),
    image: plain?.image || photos[0] || LISTING_IMAGE_PLACEHOLDER,
    photos,
    features: Array.isArray(plain?.features) ? plain.features.filter(Boolean) : [],
    specifications: plain?.specifications || plain?.specs || {},
    specs: plain?.specifications || plain?.specs || {},
    condition: plain?.condition || 'Good',
    time: plain?.time || formatListingTime(plain?.createdAt),
  };
};

// Create new product listing
const createProduct = asyncHandler(async (req, res) => {
  const {
    title, description, price, category, stock,
    location, condition, originalPrice,
  } = req.body;

  // Parse fields sent as stringified JSON in FormData
  let parsedTags = [];
  let parsedFeatures = [];
  let parsedSpecs = {};
  
  try { parsedTags = req.body.tags ? JSON.parse(req.body.tags) : []; } 
  catch(e) { parsedTags = Array.isArray(req.body.tags) ? req.body.tags : []; }
  
  try { parsedFeatures = req.body.features ? JSON.parse(req.body.features) : []; } 
  catch(e) { parsedFeatures = Array.isArray(req.body.features) ? req.body.features : []; }
  
  try { parsedSpecs = req.body.specifications ? JSON.parse(req.body.specifications) : (req.body.specs ? JSON.parse(req.body.specs) : {}); } 
  catch(e) { parsedSpecs = req.body.specifications || req.body.specs || {}; }

  // Extract uploaded image URLs from Cloudinary
  const uploadedPhotos = req.files ? req.files.map(file => file.path) : [];
  
  const normalizedImages = normalizeImages(uploadedPhotos.length > 0 ? uploadedPhotos : (req.body.photos || req.body.images), title);

  const product = new Product({
    title,
    description,
    price,
    originalPrice: originalPrice || price,
    category,
    stock: Number(stock ?? 1),
    images: normalizedImages.length > 0 ? normalizedImages : [{ url: LISTING_IMAGE_PLACEHOLDER, altText: title }],
    location,
    tags: Array.isArray(parsedTags) ? parsedTags : [],
    features: Array.isArray(parsedFeatures) ? parsedFeatures.filter(Boolean) : [],
    specifications: parsedSpecs,
    condition: condition || parsedSpecs.Condition || 'Good',
    // New ads always start active and not featured; an admin features listings
    featured: false,
    status: 'active',
    seller: req.userId,
  });

  await product.save();
  res.status(201).json({
    success: true,
    message: 'Product created successfully',
    product: normalizeProduct(product),
  });
});

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: -1 },
};
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 48;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toNumber = (value) => {
  if (value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

// Build a MongoDB filter from query params. Only active listings are public.
export const buildProductFilter = (query = {}) => {
  const { category, search, condition, location, featured } = query;
  const filter = { status: 'active' };

  if (category && category.toLowerCase() !== 'all' && category.toLowerCase() !== 'all ads') {
    filter.category = new RegExp(`^${escapeRegex(String(category))}$`, 'i');
  }
  if (condition) filter.condition = new RegExp(`^${escapeRegex(String(condition))}$`, 'i');
  if (location) filter.location = new RegExp(escapeRegex(String(location)), 'i');
  if (featured === 'true') filter.featured = true;

  const minPrice = toNumber(query.minPrice);
  const maxPrice = toNumber(query.maxPrice);
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }

  // Typed search: partial, case-insensitive match so "iph" finds "iPhone".
  // `keywords` (comma separated, from smart search) matches listings containing ANY of the
  // words as whole words, so "bike" doesn't pull in "biker jacket" or "cycle" in "battery cycles".
  const term = String(search || '').trim().slice(0, 100);
  const keywords = String(query.keywords || '')
    .split(',')
    .map((k) => k.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 5);
  const words = keywords.length ? keywords : term ? [term] : [];
  if (words.length) {
    const alternatives = words.map(escapeRegex).join('|');
    const re = keywords.length ? new RegExp(`\\b(?:${alternatives})\\b`, 'i') : new RegExp(alternatives, 'i');
    filter.$or = [{ title: re }, { description: re }, { tags: re }, { location: re }, { category: re }];
  }
  return filter;
};

// Parse page/limit/sort with safe bounds
export const parseListOptions = (query = {}) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(query.limit, 10) || DEFAULT_LIMIT));
  const sort = SORTS[query.sort] || SORTS.newest;
  return { page, limit, sort, skip: (page - 1) * limit };
};

// List products with filters, sorting and pagination.
// Response: { products, page, limit, total, totalPages, hasMore }
const getAllProducts = asyncHandler(async (req, res) => {
  const filter = buildProductFilter(req.query);
  const { page, limit, sort, skip } = parseListOptions(req.query);

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('seller', 'name')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  res.status(200).json({
    success: true,
    products: products.map(normalizeProduct),
    page,
    limit,
    total,
    totalPages,
    hasMore: page < totalPages,
  });
});

// Fetch single product by ID
const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('seller', 'name email phone');
  if (!product) {
    const error = new Error('Product not found');
    error.status = 404;
    throw error;
  }
  // Count a view unless the seller is looking at their own listing
  const sellerId = String(product.seller?._id ?? product.seller);
  if (sellerId !== req.userId) {
    Product.updateOne({ _id: product._id }, { $inc: { views: 1 } }).catch(() => {});
  }

  res.status(200).json({ success: true, product: normalizeProduct(product) });
});

// Statuses a seller may set on their own listing
const SELLER_STATUSES = ['active', 'inactive', 'sold'];

// Update product (seller authorization required)
const updateProduct = asyncHandler(async (req, res) => {
  // `featured` is left out on purpose: only an admin decides what is featured
  const { title, description, price, stock, images, photos, status, tags, features, specifications, specs, condition, location } = req.body;

  const product = await Product.findById(req.params.id);
  if (!product) {
    const error = new Error('Product not found');
    error.status = 404;
    throw error;
  }

  if (product.seller.toString() !== req.userId) {
    const error = new Error('Unauthorized to modify this product');
    error.status = 403;
    throw error;
  }

  if (status !== undefined && !SELLER_STATUSES.includes(status)) {
    const error = new Error(`Status must be one of: ${SELLER_STATUSES.join(', ')}`);
    error.status = 400;
    throw error;
  }

  // Only change the fields that were sent, so marking an ad as sold
  // doesn't wipe its photos or description
  const changes = { title, description, price, stock, status, tags, features, condition, location };
  const specsValue = specifications ?? specs;
  if (specsValue !== undefined) changes.specifications = specsValue;
  const imageValue = images ?? photos;
  if (imageValue !== undefined) changes.images = normalizeImages(imageValue, title ?? product.title);
  const update = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));

  const updatedProduct = await Product.findByIdAndUpdate(req.params.id, update, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    success: true,
    message: 'Product updated successfully',
    product: normalizeProduct(updatedProduct),
  });
});

// Delete product (seller authorization required)
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    const error = new Error('Product not found');
    error.status = 404;
    throw error;
  }

  if (product.seller.toString() !== req.userId) {
    const error = new Error('Unauthorized to delete this product');
    error.status = 403;
    throw error;
  }

  await Product.findByIdAndDelete(req.params.id);
  res.status(200).json({ success: true, message: 'Product deleted successfully' });
});

// Fetch all products by specific seller (public, so no contact details)
const getProductsBySeller = asyncHandler(async (req, res) => {
  const products = await Product.find({ seller: req.params.sellerId }).populate('seller', 'name');
  res.status(200).json({ success: true, products: products.map(normalizeProduct) });
});

// Pure helper so the numbers can be tested without a database.
// Revenue only counts this seller's items in orders that weren't cancelled.
export const summarizeSellerDashboard = (listings, orders, sellerProductIds) => {
  const mine = new Set(sellerProductIds.map(String));
  const sellerOrders = orders.map((order) => {
    const items = (order.items || []).filter((item) => mine.has(String(item.product?._id ?? item.product)));
    const amount = items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);
    return {
      id: String(order._id),
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      buyer: order.user?.name || 'Buyer',
      city: order.shippingAddress?.city || '',
      items: items.map((item) => ({ title: item.title, quantity: item.quantity, price: item.price, image: item.image })),
      amount,
    };
  });

  const count = (status) => listings.filter((l) => l.status === status).length;
  return {
    stats: {
      totalListings: listings.length,
      active: count('active'),
      sold: count('sold'),
      inactive: count('inactive'),
      totalViews: listings.reduce((sum, l) => sum + (l.views || 0), 0),
      orders: sellerOrders.length,
      revenue: sellerOrders.filter((o) => o.orderStatus !== 'cancelled').reduce((sum, o) => sum + o.amount, 0),
    },
    orders: sellerOrders,
  };
};

// Everything the seller dashboard needs in one request
const getSellerDashboard = asyncHandler(async (req, res) => {
  const listings = await Product.find({ seller: req.userId }).sort({ createdAt: -1 });
  const ids = listings.map((l) => l._id);
  const orders = ids.length
    ? await Order.find({ 'items.product': { $in: ids } })
        .populate('user', 'name')
        .sort({ createdAt: -1 })
        .limit(100)
    : [];

  const { stats, orders: sellerOrders } = summarizeSellerDashboard(listings, orders, ids);
  res.status(200).json({
    success: true,
    stats,
    listings: listings.map((l) => ({ ...normalizeProduct(l), views: l.views || 0 })),
    orders: sellerOrders,
  });
});

export { getSellerDashboard, createProduct, getAllProducts, getProductById, updateProduct, deleteProduct, getProductsBySeller };