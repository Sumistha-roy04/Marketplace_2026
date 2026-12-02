// Seller dashboard numbers and the seller-side listing updates. Database calls are mocked.
import { test, describe, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { default: Product } = await import('../src/models/Product.js');
const { summarizeSellerDashboard } = await import('../src/controllers/productController.js');

const SELLER = '64b000000000000000000001';
const OTHER = '64b000000000000000000009';
const MINE = '64b0000000000000000000c1';
const NOT_MINE = '64b0000000000000000000c2';
const auth = (id) => ({ Authorization: `Bearer ${jwt.sign({ userId: id }, process.env.JWT_SECRET)}` });

afterEach(() => mock.restoreAll());

describe('summarizeSellerDashboard', () => {
  const listings = [
    { _id: MINE, status: 'active', views: 10 },
    { _id: '64b0000000000000000000c3', status: 'sold', views: 5 },
  ];
  const orders = [
    {
      _id: 'o1',
      orderNumber: 'ORD-1',
      orderStatus: 'delivered',
      user: { name: 'Asha' },
      items: [
        { product: MINE, title: 'Mine', price: 1000, quantity: 2 },
        { product: NOT_MINE, title: 'Someone else', price: 9999, quantity: 1 },
      ],
    },
    { _id: 'o2', orderNumber: 'ORD-2', orderStatus: 'cancelled', items: [{ product: MINE, price: 500, quantity: 1 }] },
  ];

  test('counts listings, views and revenue from this seller only', () => {
    const { stats, orders: out } = summarizeSellerDashboard(listings, orders, [MINE, '64b0000000000000000000c3']);
    assert.deepEqual(stats, { totalListings: 2, active: 1, sold: 1, inactive: 0, totalViews: 15, orders: 2, revenue: 2000 });
    assert.equal(out[0].items.length, 1, "another seller's item is hidden");
    assert.equal(out[0].buyer, 'Asha');
    assert.equal(out[1].amount, 500);
  });
});

describe('seller routes', () => {
  test('GET /api/products/dashboard needs a login', async () => {
    const res = await request(app).get('/api/products/dashboard');
    assert.equal(res.status, 401);
  });

  test('marking an ad as sold changes only the status', async () => {
    mock.method(Product, 'findById', async () => ({ _id: MINE, seller: SELLER, title: 'Phone' }));
    const update = mock.method(Product, 'findByIdAndUpdate', async (id, change) => ({ _id: id, title: 'Phone', ...change }));

    const res = await request(app).put(`/api/products/${MINE}`).set(auth(SELLER)).send({ status: 'sold' });

    assert.equal(res.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[1], { status: 'sold' });
  });

  test('a seller cannot feature their own ad or set an unknown status', async () => {
    mock.method(Product, 'findById', async () => ({ _id: MINE, seller: SELLER, title: 'Phone' }));
    const update = mock.method(Product, 'findByIdAndUpdate', async (id, change) => ({ _id: id, ...change }));

    const featured = await request(app).put(`/api/products/${MINE}`).set(auth(SELLER)).send({ featured: true, price: 100 });
    assert.equal(featured.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[1], { price: 100 });

    const archived = await request(app).put(`/api/products/${MINE}`).set(auth(SELLER)).send({ status: 'archived' });
    assert.equal(archived.status, 400);
  });

  test("someone else can't edit the listing", async () => {
    mock.method(Product, 'findById', async () => ({ _id: MINE, seller: SELLER }));
    const res = await request(app).put(`/api/products/${MINE}`).set(auth(OTHER)).send({ status: 'sold' });
    assert.equal(res.status, 403);
  });

  test('opening a listing counts a view, except for the seller', async () => {
    const product = { _id: MINE, seller: { _id: SELLER, name: 'S' }, title: 'Phone', images: [] };
    mock.method(Product, 'findById', () => ({ populate: async () => product }));
    const inc = mock.method(Product, 'updateOne', async () => ({}));

    await request(app).get(`/api/products/${MINE}`).set(auth(OTHER));
    await request(app).get(`/api/products/${MINE}`);
    await request(app).get(`/api/products/${MINE}`).set(auth(SELLER));

    assert.equal(inc.mock.callCount(), 2);
    assert.deepEqual(inc.mock.calls[0].arguments[1], { $inc: { views: 1 } });
  });
});
