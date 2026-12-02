// Admin panel routes. Database calls are mocked.
import { test, describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { default: User } = await import('../src/models/User.js');
const { default: Product } = await import('../src/models/Product.js');
const { paging } = await import('../src/controllers/adminController.js');

const USER_ID = '64b000000000000000000001';
const ADMIN_ID = '64b000000000000000000002';
const PRODUCT_ID = '64b0000000000000000000d1';
const auth = (id) => ({ Authorization: `Bearer ${jwt.sign({ userId: id }, process.env.JWT_SECRET)}` });

beforeEach(() => {
  mock.method(User, 'findById', (id) => ({
    select: async () => {
      if (String(id) === USER_ID) return { _id: USER_ID, role: 'user' };
      if (String(id) === ADMIN_ID) return { _id: ADMIN_ID, role: 'admin' };
      return null;
    },
  }));
});
afterEach(() => mock.restoreAll());

describe('admin access', () => {
  test('every admin route rejects normal users', async () => {
    for (const [method, path] of [
      ['get', '/api/admin/stats'],
      ['get', '/api/admin/products'],
      ['patch', `/api/admin/products/${PRODUCT_ID}`],
      ['get', '/api/admin/users'],
      ['patch', `/api/admin/users/${USER_ID}`],
      ['get', '/api/admin/orders'],
    ]) {
      const res = await request(app)[method](path).set(auth(USER_ID)).send({});
      assert.equal(res.status, 403, `${method} ${path}`);
    }
  });

  test('a suspended admin is locked out', async () => {
    mock.restoreAll();
    mock.method(User, 'findById', () => ({ select: async () => ({ _id: ADMIN_ID, role: 'admin', isActive: false }) }));
    const res = await request(app).get('/api/admin/stats').set(auth(ADMIN_ID));
    assert.equal(res.status, 403);
  });

  test('paging never goes below page 1', () => {
    assert.deepEqual(paging({ page: '-4' }), { page: 1, skip: 0, limit: 20 });
    assert.deepEqual(paging({ page: '3' }), { page: 3, skip: 40, limit: 20 });
  });
});

describe('moderating listings', () => {
  test('an admin can feature and hide a listing', async () => {
    const update = mock.method(Product, 'findByIdAndUpdate', async (id, change) => ({ _id: id, status: 'active', featured: false, ...change }));
    const res = await request(app)
      .patch(`/api/admin/products/${PRODUCT_ID}`)
      .set(auth(ADMIN_ID))
      .send({ featured: true, status: 'inactive' });
    assert.equal(res.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[1], { status: 'inactive', featured: true });
    assert.deepEqual(res.body.product, { id: PRODUCT_ID, status: 'inactive', featured: true });
  });

  test('rejects unknown statuses and empty updates', async () => {
    const bad = await request(app).patch(`/api/admin/products/${PRODUCT_ID}`).set(auth(ADMIN_ID)).send({ status: 'deleted' });
    assert.equal(bad.status, 400);
    const empty = await request(app).patch(`/api/admin/products/${PRODUCT_ID}`).set(auth(ADMIN_ID)).send({ title: 'x' });
    assert.equal(empty.status, 400);
    const badId = await request(app).patch('/api/admin/products/not-an-id').set(auth(ADMIN_ID)).send({ featured: true });
    assert.equal(badId.status, 400);
  });
});

describe('managing users', () => {
  test('an admin can suspend a user but not themselves', async () => {
    mock.method(User, 'findByIdAndUpdate', (id, change) => ({ select: async () => ({ _id: id, ...change }) }));
    const ok = await request(app).patch(`/api/admin/users/${USER_ID}`).set(auth(ADMIN_ID)).send({ isActive: false });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.body.user, { id: USER_ID, isActive: false });

    const self = await request(app).patch(`/api/admin/users/${ADMIN_ID}`).set(auth(ADMIN_ID)).send({ isActive: false });
    assert.equal(self.status, 400);
  });

  test('a suspended user cannot log in', async () => {
    mock.method(User, 'findOne', () => ({
      select: async () => ({ _id: USER_ID, isActive: false, matchPassword: async () => true }),
    }));
    const res = await request(app).post('/api/users/login').send({ email: 'a@b.com', password: 'secret1' });
    assert.equal(res.status, 403);
  });
});

test('browsers are allowed to send PATCH requests (CORS preflight)', async () => {
  const res = await request(app)
    .options('/api/admin/products/x')
    .set('Origin', 'http://localhost:5173')
    .set('Access-Control-Request-Method', 'PATCH');
  assert.match(res.headers['access-control-allow-methods'] || '', /PATCH/);
});
