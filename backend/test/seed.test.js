import { test, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import Product from '../src/models/Product.js';
import Review from '../src/models/Review.js';
import { demoProducts } from '../src/seed/demoProducts.js';
import { seedDemoData, DEMO_SELLER_EMAIL } from '../src/seed/seed.js';

afterEach(() => mock.restoreAll());

const SELLER_ID = new mongoose.Types.ObjectId();

test('every demo product passes the Product schema validation', () => {
  for (const { photo, ...data } of demoProducts) {
    const err = new Product({ ...data, seller: SELLER_ID }).validateSync();
    assert.equal(err, undefined, `${data.title}: ${err?.message}`);
  }
});

test('the demo seller passes the User schema validation', () => {
  const err = new User({ name: 'Marketplace Demo', email: DEMO_SELLER_EMAIL, password: 'x'.repeat(64) }).validateSync();
  assert.equal(err, undefined, err?.message);
});

test('emails with long top-level domains are accepted', () => {
  for (const email of ['a@b.co', 'sumi@kiit.ac.in', 'dev@startup.tech', 'me@mail.info']) {
    assert.equal(new User({ name: 'A', email, password: 'secret1' }).validateSync(), undefined, email);
  }
  assert.ok(new User({ name: 'A', email: 'not-an-email', password: 'secret1' }).validateSync());
});

test('demo products have unique titles and an image each', () => {
  const titles = demoProducts.map((p) => p.title);
  assert.equal(new Set(titles).size, titles.length);
  for (const p of demoProducts) assert.match(p.images[0].url, /^https:\/\/images\.unsplash\.com\//);
});

test('seeding only inserts products that are missing', async () => {
  mock.method(User, 'findOne', async () => ({ _id: SELLER_ID }));
  mock.method(Product, 'exists', async ({ title }) => title === demoProducts[0].title);
  const create = mock.method(Product, 'create', async () => ({}));
  const del = mock.method(Product, 'deleteMany', async () => ({ deletedCount: 0 }));

  const { created } = await seedDemoData({ log: () => {} });
  assert.equal(created, demoProducts.length - 1);
  assert.equal(create.mock.callCount(), demoProducts.length - 1);
  assert.equal(del.mock.callCount(), 0, 'nothing is deleted without an option');
});

test('deleteBefore only removes listings older than the given date', async () => {
  mock.method(User, 'findOne', async () => ({ _id: SELLER_ID }));
  mock.method(Product, 'exists', async () => true);
  const delProducts = mock.method(Product, 'deleteMany', async () => ({ deletedCount: 14 }));
  const delReviews = mock.method(Review, 'deleteMany', async () => ({ deletedCount: 0 }));

  const cutoff = new Date('2026-06-01');
  await seedDemoData({ deleteBefore: cutoff, log: () => {} });
  assert.deepEqual(delProducts.mock.calls[0].arguments[0], { createdAt: { $lt: cutoff } });
  assert.deepEqual(delReviews.mock.calls[0].arguments[0], { createdAt: { $lt: cutoff } });
});
