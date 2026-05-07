import Product from '../models/Product.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const LISTING_PLACEHOLDER_IMAGE = 'https://via.placeholder.com/800x600?text=Marketplace+Listing';

const formatListingTime = (createdAt) => {
  if (!createdAt) return 'Just now';

  const diffMs = Date.now() - new Date(createdAt).getTime();
  const minutes = Math.max(1, Math.round(diffMs / 60000));

  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;

  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
};

const normalizeImages = (images = [], title = '') => {
  const list = Array.isArray(images) ? images : [];

  return list
    .map((item) => {
      if (typeof item === 'string') {
        return { url: item, altText: title };
      }

      if (item && typeof item === 'object') {
        return {
          url: item.url || item.src || '',
          altText: item.altText || title,
        };
      }

      return null;
    })
    .filter((item) => item && item.url);
};

const normalizeProduct = (product) => {
  const plain = product?.toObject ? product.toObject() : product;
  const photos = Array.isArray(plain?.images)
    ? plain.images.map((item) => item?.url).filter(Boolean)
    : [];

  const image = plain?.image || photos[0] || LISTING_PLACEHOLDER_IMAGE;
  const specifications = plain?.specifications || plain?.specs || {};
  const features = Array.isArray(plain?.features) ? plain.features.filter(Boolean) : [];

  return {
    ...plain,
    id: String(plain?._id || plain?.id),
    image,
    photos,
    features,
    specifications,
    specs: specifications,
    condition: plain?.condition || 'Good',
    time: plain?.time || formatListingTime(plain?.createdAt),
  };
};

const buildProductFilter = (query = {}) => {
  const { category, search, minPrice, maxPrice, status = 'active' } = query;
  const filter = { status };

  if (category) {
    filter.category = category;
  }

  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = parseFloat(minPrice);
    if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
  }

  if (search) {
    filter.$text = { $search: search };
  }

  return filter;
};

// Enable sellers to list new products with details and inventory management
const createProduct = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    price,
    category,
    stock,
    images,
    photos,
    location,
    tags,
    features,
    specifications,
    specs,
    condition,
    featured,
    originalPrice,
    status,
  } = req.body;

  const normalizedImages = normalizeImages(images || photos, title);
  const normalizedSpecs = specifications || specs || {};

  const product = new Product({
    title,
    description,
    price,
    originalPrice: originalPrice || price,
    category,
    stock: Number(stock ?? 1),
    images: normalizedImages.length > 0 ? normalizedImages : [{ url: LISTING_PLACEHOLDER_IMAGE, altText: title }],
    location,
    tags: Array.isArray(tags) ? tags : [],
    features: Array.isArray(features) ? features.filter(Boolean) : [],
    specifications: normalizedSpecs,
    condition: condition || normalizedSpecs.Condition || normalizedSpecs.condition || 'Good',
    featured: Boolean(featured),
    status: status || 'active',
    seller: req.userId,
  });

  await product.save();

  res.status(201).json({
    message: 'Product created successfully',
    product: normalizeProduct(product),
  });
});

// Browse and filter products by category, price range, search terms with pagination
const getAllProducts = asyncHandler(async (req, res) => {
  const filter = buildProductFilter(req.query);

  const products = await Product.find(filter)
    .populate('seller', 'name email phone')
    .sort({ createdAt: -1 });

  res.status(200).json({ products: products.map(normalizeProduct) });
});

// Retrieve detailed information for a specific product including seller details
const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('seller', 'name email phone');

  if (!product) {
    const error = new Error('Product not found');
    error.status = 404;
    throw error;
  }

  res.status(200).json({ product: normalizeProduct(product) });
});

// Allow sellers to modify their product listings with authorization verification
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
      title,
      description,
      price,
      stock,
      images: normalizeImages(images || photos, title),
      status,
      tags,
      features,
      specifications: specifications || specs,
      condition,
      featured,
      location,
      updatedAt: Date.now(),
    },
    { new: true, runValidators: true }
  );

  res.status(200).json({
    message: 'Product updated successfully',
    product: normalizeProduct(updatedProduct),
  });
});

// Enable sellers to remove their products from marketplace permanently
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

  res.status(200).json({ message: 'Product deleted successfully' });
});

// Retrieve all products listed by a specific seller with seller information
const getProductsBySeller = asyncHandler(async (req, res) => {
  const products = await Product.find({ seller: req.params.sellerId }).populate('seller', 'name email phone');

  res.status(200).json({ products: products.map(normalizeProduct) });
});

export{createProduct, getAllProducts, getProductById, updateProduct, deleteProduct, getProductsBySeller};