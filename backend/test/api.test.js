// API tests that run without a database: Mongoose model calls are mocked,
// so these check routing, auth, permissions and order maths only.
import { test, describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { default: User } = await import('../src/models/User.js');
const { default: Order } = await import('../src/models/Order.js');

const USER_ID = '64b000000000000000000001';
const ADMIN_ID = '64b000000000000000000002';
const ORDER_ID = '64b0000000000000000000aa';

const tokenFor = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET);
const auth = (userId) => ({ Authorization: `Bearer ${tokenFor(userId)}` });

// Pretend the database holds one normal user and one admin
const mockUsers = () =>
  mock.method(User, 'findById', (id) => ({
    select: async () => {
      if (String(id) === USER_ID) return { _id: USER_ID, role: 'user' };
      if (String(id) === ADMIN_ID) return { _id: ADMIN_ID, role: 'admin' };
      return null;
    },
  }));

beforeEach(() => mockUsers());
afterEach(() => mock.restoreAll());

describe('health and auth', () => {
  test('GET /health is public', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'operational');
  });

  test('protected route without a token returns 401', async () => {
    const res = await request(app).get('/api/orders');
    assert.equal(res.status, 401);
  });

  test('a token signed with the wrong secret is rejected', async () => {
    const bad = jwt.sign({ userId: USER_ID }, 'not-the-secret');
    const res = await request(app).get('/api/orders').set('Authorization', `Bearer ${bad}`);
    assert.equal(res.status, 401);
  });

  test('login without a password returns 400', async () => {
    const res = await request(app).post('/api/users/login').send({ email: 'a@b.com' });
    assert.equal(res.status, 400);
  });

  test('unknown endpoints return JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });
});

describe('admin-only routes', () => {
  test('a normal user cannot list all users', async () => {
    const find = mock.method(User, 'find', () => ({ select: async () => [] }));
    const res = await request(app).get('/api/users').set(auth(USER_ID));
    assert.equal(res.status, 403);
    assert.equal(find.mock.callCount(), 0);
  });

  test('an admin can list all users', async () => {
    mock.method(User, 'find', () => ({ select: async () => [{ name: 'Asha' }] }));
    const res = await request(app).get('/api/users').set(auth(ADMIN_ID));
    assert.equal(res.status, 200);
    assert.equal(res.body.users.length, 1);
  });

  test("a normal user cannot change someone's order status", async () => {
    const update = mock.method(Order, 'findByIdAndUpdate', async () => ({}));
    const res = await request(app)
      .put(`/api/orders/${ORDER_ID}`)
      .set(auth(USER_ID))
      .send({ orderStatus: 'delivered' });
    assert.equal(res.status, 403);
    assert.equal(update.mock.callCount(), 0);
  });

  test('an admin can change an order status', async () => {
    mock.method(Order, 'findByIdAndUpdate', async () => ({ _id: ORDER_ID, orderStatus: 'shipped' }));
    const res = await request(app)
      .put(`/api/orders/${ORDER_ID}`)
      .set(auth(ADMIN_ID))
      .send({ orderStatus: 'shipped' });
    assert.equal(res.status, 200);
    assert.equal(res.body.order.orderStatus, 'shipped');
  });

  test('a normal user cannot list every order', async () => {
    const res = await request(app).get('/api/orders/admin/all').set(auth(USER_ID));
    assert.equal(res.status, 403);
  });

  test('a deleted account is treated as not admin', async () => {
    const res = await request(app).get('/api/users').set(auth('64b0000000000000000000ff'));
    assert.equal(res.status, 403);
  });
});

describe('orders', () => {
  test('preview computes totals and never saves, even if body says preview:false', async () => {
    const save = mock.method(Order.prototype, 'save', async () => {});
    const res = await request(app)
      .post('/api/orders/preview')
      .set(auth(USER_ID))
      .send({ preview: false, items: [{ title: 'Desk', price: 600, quantity: 1 }] });
    assert.equal(res.status, 200);
    assert.equal(save.mock.callCount(), 0);
    // 600 items + free delivery (over 500) + 20 platform fee + 5% GST (30)
    assert.deepEqual(res.body.totals, {
      itemTotal: 600, deliveryFee: 0, platformFee: 20, gst: 30, totalAmount: 650,
    });
  });

  test('small orders pay a delivery fee', async () => {
    const res = await request(app)
      .post('/api/orders/preview')
      .set(auth(USER_ID))
      .send({ items: [{ title: 'Pen', price: 100, quantity: 2 }] });
    assert.equal(res.body.totals.deliveryFee, 49);
    assert.equal(res.body.totals.totalAmount, 200 + 49 + 20 + 10);
  });

  test('an empty cart is rejected', async () => {
    const res = await request(app).post('/api/orders').set(auth(USER_ID)).send({ items: [] });
    assert.equal(res.status, 400);
  });

  for (const quantity of [-1, 0, 1.5, 1000]) {
    test(`quantity ${quantity} is rejected`, async () => {
      const save = mock.method(Order.prototype, 'save', async () => {});
      const res = await request(app)
        .post('/api/orders')
        .set(auth(USER_ID))
        .send({ items: [{ title: 'Phone', price: 100, quantity }] });
      assert.equal(res.status, 400);
      assert.equal(save.mock.callCount(), 0);
    });
  }

  test('a negative price is rejected', async () => {
    const res = await request(app)
      .post('/api/orders/preview')
      .set(auth(USER_ID))
      .send({ items: [{ title: 'Free money', price: -500, quantity: 1 }] });
    assert.equal(res.status, 400);
  });

  test("a user cannot read another user's order", async () => {
    mock.method(Order, 'findById', () => ({
      populate: async () => ({ _id: ORDER_ID, user: { toString: () => ADMIN_ID } }),
    }));
    const res = await request(app).get(`/api/orders/${ORDER_ID}`).set(auth(USER_ID));
    assert.equal(res.status, 403);
  });
});
