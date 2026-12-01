// Load .env before anything else reads process.env
import 'dotenv/config';
import app from './app.js';
import connectDB from './index/db.js';

const PORT = process.env.PORT || 2000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Connect to MongoDB first, then start accepting requests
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
