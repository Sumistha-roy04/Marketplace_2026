import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import userRoutes from './routes/userRoutes.js';
import productRoutes from './routes/productRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import { razorpayWebhook } from './controllers/paymentController.js';

const app = express();

// Render/Netlify sit behind a proxy; needed so rate limiting sees the real client IP
app.set('trust proxy', 1);

const NODE_ENV = process.env.NODE_ENV || 'development';

export const allowedOrigins = [
  process.env.ORIGIN_1,
  process.env.ORIGIN_2,
  process.env.ORIGIN_3,
  process.env.ORIGIN_4,
  process.env.ORIGIN_5,
  "http://localhost:5173",
  "https://marketplace-2026.netlify.app",
  "https://marketplace-frontend-i4em.onrender.com",
].filter(Boolean);

const corsOptions = {
  origin: allowedOrigins,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
// Razorpay webhooks are signed over the raw body, so this route must read it before express.json
app.post('/api/payments/razorpay/webhook', express.raw({ type: 'application/json', limit: '1mb' }), razorpayWebhook);

// AI routes parse their own (larger) JSON body for photos
app.use('/api/ai', aiRoutes);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ limit: '1mb', extended: true }));

// Slow down password guessing on login/register
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT || 20),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts, please try again in a few minutes' },
});
app.use('/api/users/login', authLimiter);
app.use('/api/users/register', authLimiter);

// Render pings this to check the service is up
app.get('/health', (req, res) => {
  res.json({ status: 'operational', environment: NODE_ENV });
});

// Route handlers
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/payments', paymentRoutes);

// 404 fallback
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Endpoint not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  const statusCode = err.status || err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // Parse known error types
  if (err.name === 'ValidationError') {
    message = Object.values(err.errors).map(e => e.message).join(', ');
  } else if (err.code === 11000) {
    message = `${Object.keys(err.keyValue)[0]} already exists`;
  } else if (err.name === 'CastError') {
    message = 'Invalid resource identifier';
  }

  if (NODE_ENV === 'test') {
    // keep test output readable
  } else if (NODE_ENV === 'production') {
    console.error(`[${statusCode}] ${message}`);
  } else {
    console.error(`[Error] ${statusCode}:`, err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(NODE_ENV === 'development' && { stack: err.stack }),
  });
});

export default app;
