import crypto from 'node:crypto';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import { demoProducts } from './demoProducts.js';

export const DEMO_SELLER_EMAIL = 'demo.seller@marketplace.demo';

// Create (or reuse) the demo seller and insert any demo products that are missing.
// Options:
//   reset: delete every product and review first (local use only)
//   deleteBefore: a Date; delete products and reviews created before it.
//     Used once on production to clear old test listings. Running it again
//     is harmless because nothing new is older than that date.
// Safe to run more than once: demo products are matched by title.
export async function seedDemoData({ reset = false, deleteBefore = null, log = console.log } = {}) {
  const filter = reset ? {} : deleteBefore ? { createdAt: { $lt: deleteBefore } } : null;
  if (filter) {
    const products = await Product.deleteMany(filter);
    const reviews = await Review.deleteMany(filter);
    log(`[Seed] Deleted ${products.deletedCount} products and ${reviews.deletedCount} reviews`);
  }

  let seller = await User.findOne({ email: DEMO_SELLER_EMAIL });
  if (!seller) {
    // Random password nobody knows: the demo seller can't be logged into
    seller = await User.create({
      name: 'Marketplace Demo',
      email: DEMO_SELLER_EMAIL,
      password: crypto.randomBytes(32).toString('hex'),
    });
    log('[Seed] Created demo seller');
  }

  let created = 0;
  for (const [i, item] of demoProducts.entries()) {
    const { photo, ...data } = item;
    const exists = await Product.exists({ title: data.title, seller: seller._id });
    if (exists) continue;
    // Spread createdAt over the last day so listings show "45m ago", "5h ago", ...
    const createdAt = new Date(Date.now() - i * 45 * 60 * 1000);
    await Product.create({ ...data, seller: seller._id, createdAt, updatedAt: createdAt });
    created += 1;
  }
  log(`[Seed] Added ${created} demo products (${demoProducts.length - created} already existed)`);
  return { created };
}
