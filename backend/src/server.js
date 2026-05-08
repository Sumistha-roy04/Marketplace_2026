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
const BASE_PORT = parseInt(process.env.PORT, 10) || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';
const MAX_PORT = BASE_PORT + 10;

connectDB().catch((error) => {
  console.error('[Database] Connection failed:', error.message);
  process.exit(1);
});

// Allow localhost on any port in development, restrict to CORS_ORIGIN in production
const getCorsOrigin = () => {
  if (NODE_ENV === 'development') {
    return (origin, callback) => {
      if (!origin || origin.includes('localhost') || origin.includes('127.0.0.1')) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    };
  }
  return process.env.CORS_ORIGIN || 'http://localhost:5173';
};

app.use(cors({ origin: getCorsOrigin(), credentials: true }));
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

const startServer = (port) => {
  const server = app.listen(port, () => {
    console.log(`[Server] Started on port ${port} | Environment: ${NODE_ENV}`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE' && port < MAX_PORT) {
      console.warn(`[Server] Port ${port} in use, trying ${port + 1}...`);
      startServer(port + 1);
    } else if (error.code === 'EADDRINUSE') {
      console.error(`[Server] All ports ${BASE_PORT}-${MAX_PORT} are in use`);
      process.exit(1);
    } else {
      console.error('[Server] Startup error:', error);
      process.exit(1);
    }
  });
};

startServer(BASE_PORT);
