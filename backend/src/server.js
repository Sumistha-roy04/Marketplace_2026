import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './index/db.js';
import userRoutes from './routes/userRoutes.js';
import productRoutes from './routes/productRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';

dotenv.config();

const app = express();


const PORT = process.env.PORT || 2000;
const NODE_ENV = process.env.NODE_ENV || 'development';

const allowedOrigins = [
  process.env.ORIGIN_1,
  process.env.ORIGIN_2,
  process.env.ORIGIN_3,
  process.env.ORIGIN_4,
  process.env.ORIGIN_5,
  "http://localhost:5173",
  "https://marketplace-2026.netlify.app"
].filter(Boolean);

const corsOptions = {
  origin: allowedOrigins,
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.get('/health', (req, res) => {
  res.json({ status: 'operational', environment: NODE_ENV });
});

// Route handlers
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/reviews', reviewRoutes);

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

  if (NODE_ENV === 'production') {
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

// Professional database and server initialization
connectDB()
  .then(() => {
    app.on('error', (err) => {
      console.error('[Server] Critical runtime error:', err);
    });

    app.listen(PORT, () => {
      console.log(`[Server] App is running at the port: ${PORT}`);
      console.log(`[Server] Environment: ${NODE_ENV}`);
    });
  })
  .catch((err) => {
    console.error('[Database] MongoDB connection failed:', err);
    process.exit(1);
  });
