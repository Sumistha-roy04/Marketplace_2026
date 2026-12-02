import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    price: {
      type: Number,
      required: true,
      min: [0, 'Price cannot be negative'],
    },
    originalPrice: {
      type: Number,
      min: [0, 'Price cannot be negative'],
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative'],
      max: [100, 'Discount cannot exceed 100'],
    },
    category: {
      type: String,
      required: true,
      trim: true,
      enum: [
        'Vehicles',
        'Property',
        'Electronics',
        'Books',
        'Furniture',
        'Jobs',
        'Fashion',
        'Hobbies',
        'Other',
      ],
    },
    condition: {
      type: String,
      trim: true,
      default: 'Good',
    },
    images: [
      {
        url: {
          type: String,
          trim: true,
          required: true,
        },
        altText: {
          type: String,
          trim: true,
        },
      },
    ],
    features: [String],
    specifications: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    stock: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },
    // How many times someone other than the seller opened the listing
    views: {
      type: Number,
      default: 0,
      min: 0,
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviews: {
      type: Number,
      default: 0,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      trim: true,
      enum: ['active', 'inactive', 'sold', 'archived'],
      default: 'active',
    },
    tags: [String],
    location: {
      type: String,
      trim: true,
    },
    featured: {
      type: Boolean,
      default: false,
    },
  }
  ,{ timestamps: true }
);

// Needed for ?search= (the API uses a $text query, which fails without a text index)
productSchema.index({ title: 'text', description: 'text', tags: 'text' });

// Speeds up the default listing query: active products, newest first
productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({ seller: 1, createdAt: -1 });

export default mongoose.model('Product', productSchema);
