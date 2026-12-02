import Product from '../models/Product.js';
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
    location, condition,
    featured, originalPrice, status,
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
    featured: Boolean(featured),
    status: status || 'active',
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

  // Partial, case-insensitive match so "iph" finds "iPhone"
  const term = String(search || '').trim().slice(0, 100);
  if (term) {
    const re = new RegExp(escapeRegex(term), 'i');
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
  res.status(200).json({ success: true, product: normalizeProduct(product) });
});

// Update product (seller authorization required)
const updateProduct = asyncHandler(async (req, res) => {
  const { title, description, price, stock, images, photos, status, tags, features, specifications, specs, condition, featured, location } = req.body;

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

  const updatedProduct = await Product.findByIdAndUpdate(
    req.params.id,
    {
      title, description, price, stock,
      images: normalizeImages(images || photos, title),
      status, tags, features,
      specifications: specifications || specs,
      condition, featured, location,
      updatedAt: Date.now(),
    },
    { new: true, runValidators: true }
  );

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

// Fetch all products by specific seller
const getProductsBySeller = asyncHandler(async (req, res) => {
  const products = await Product.find({ seller: req.params.sellerId }).populate('seller', 'name email phone');
  res.status(200).json({ success: true, products: products.map(normalizeProduct) });
});

export { createProduct, getAllProducts, getProductById, updateProduct, deleteProduct, getProductsBySeller };