// Load .env before anything else reads process.env
import 'dotenv/config';
import http from 'node:http';
import app, { allowedOrigins } from './app.js';
import { initSocket } from './realtime/socket.js';
import connectDB from './index/db.js';
import { seedDemoData } from './seed/seed.js';
import User from './models/User.js';

const PORT = process.env.PORT || 2000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Connect to MongoDB first, then start accepting requests
connectDB()
  .then(async () => {
    // Optional one-off seeding on hosts without a shell (e.g. Render free plan).
    // SEED_DEMO_DATA=true adds missing demo products.
    // SEED_DELETE_BEFORE=2026-12-01 also removes listings created before that date.
    if (process.env.SEED_DEMO_DATA === 'true') {
      const before = process.env.SEED_DELETE_BEFORE ? new Date(process.env.SEED_DELETE_BEFORE) : null;
      if (before && Number.isNaN(before.getTime())) throw new Error('SEED_DELETE_BEFORE is not a valid date');
      // A seeding problem should never take the API down
      await seedDemoData({ deleteBefore: before }).catch((err) =>
        console.error('[Seed] Failed:', err.message)
      );
    }

    // ADMIN_EMAIL=you@example.com gives that existing account the admin role on startup,
    // for hosts without a shell. `npm run make-admin -- email` does the same locally.
    if (process.env.ADMIN_EMAIL) {
      const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
      await User.updateOne({ email }, { role: 'admin', isActive: true })
        .then((r) => console.log(r.matchedCount ? `[Admin] ${email} is an admin` : `[Admin] No account for ${email} yet`))
        .catch((err) => console.error('[Admin] Failed:', err.message));
    }

    app.on('error', (err) => {
      console.error('[Server] Critical runtime error:', err);
    });

    // One HTTP server for both the REST API and Socket.IO (live chat)
    const server = http.createServer(app);
    initSocket(server, allowedOrigins);

    server.listen(PORT, () => {
      console.log(`[Server] App is running at the port: ${PORT}`);
      console.log(`[Server] Environment: ${NODE_ENV}`);
    });
  })
  .catch((err) => {
    console.error('[Database] MongoDB connection failed:', err);
    process.exit(1);
  });
