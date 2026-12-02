// Usage: npm run seed            add demo products that are missing
//        npm run seed -- --reset delete ALL products and reviews first
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../src/index/db.js';
import { seedDemoData } from '../src/seed/seed.js';

const reset = process.argv.includes('--reset');

try {
  await connectDB();
  await seedDemoData({ reset });
} catch (err) {
  console.error('[Seed] Failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
