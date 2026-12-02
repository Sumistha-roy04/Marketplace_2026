// Cart and wishlist saved on the account. Database calls are mocked.
import { test, describe, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { default: User } = await import('../src/models/User.js');
const { default: Product } = await import('../src/models/Product.js');
const { sanitizeCart, sanitizeWishlist, mergeCarts, mergeWishlists, MAX_SAVED_ITEMS } = await import(
  '../src/controllers/savedItemsController.js'
);

const USER_ID = '64b000000000000000000001';
const P1 = '64b0000000000000000000b1';
const P2 = '64b0000000000000000000b2';
const SOLD = '64b0000000000000000000b3';
const auth = { Authorization: `Bearer ${jwt.sign({ userId: USER_ID }, process.env.JWT_SECRET)}` };

const product = (id, title) => ({ _id: id, title, price: 1000, images: [{ url: `https://img/${id}` }], location: 'Pune', status: 'active', stock: 1 });

afterEach(() => mock.restoreAll());

describe('sanitizing what the browser sends', () => {
  test('drops ids that are not product ids and clamps quantities', () => {
    const items = sanitizeCart([
      { id: P1, qty: 3 },
      { id: 'mock-12', qty: 1 },
      { productId: P2, qty: 999 },
      { id: P1, qty: 0 },
    ]);
    assert.deepEqual(items, [
      { productId: P1, qty: 1 },
      { productId: P2, qty: 100 },
    ]);
  });

  test('rejects a body that is not a list', () => {
    assert.throws(() => sanitizeCart({ id: P1 }), /must be an array/);
    assert.throws(() => sanitizeWishlist('nope'), /must be an array/);
  });

  test('caps the number of saved items', () => {
    const many = Array.from({ length: 80 }, (_, i) => `64b0000000000000000${String(i).padStart(5, '0')}`);
    assert.equal(sanitizeWishlist(many).length, MAX_SAVED_ITEMS);
  });

  test('merging carts keeps the larger quantity instead of adding them', () => {
    const merged = mergeCarts(
      [{ productId: P1, qty: 2 }],
      [
        { productId: P1, qty: 1 },
        { productId: P2, qty: 1 },
      ]
    );
    assert.deepEqual(merged, [
      { productId: P1, qty: 2 },
      { productId: P2, qty: 1 },
    ]);
  });

  test('merging wishlists removes duplicates', () => {
    assert.deepEqual(mergeWishlists([P1], [P1, P2]), [P1, P2]);
  });
});

describe('cart and wishlist routes', () => {
  test('need a login', async () => {
    for (const path of ['/api/users/cart', '/api/users/wishlist']) {
      const res = await request(app).get(path);
      assert.equal(res.status, 401);
    }
  });

  test('PUT /api/users/cart returns 400 for a bad body', async () => {
    const res = await request(app).put('/api/users/cart').set(auth).send({ items: 'x' });
    assert.equal(res.status, 400);
  });

  test('PUT /api/users/cart saves only products that are still for sale', async () => {
    mock.method(Product, 'find', (filter) => ({
      select: async () => filter._id.$in.filter((id) => id !== SOLD).map((id) => ({ _id: id })),
    }));
    const update = mock.method(User, 'findByIdAndUpdate', (id, change) => ({
      select: () => ({
        populate: async () => ({
          cart: change.cart.map((c) => ({ product: product(c.product, `Item ${c.product.slice(-2)}`), qty: c.qty })),
        }),
      }),
    }));

    const res = await request(app)
      .put('/api/users/cart')
      .set(auth)
      .send({ items: [{ id: P1, qty: 2 }, { id: SOLD, qty: 1 }] });

    assert.equal(res.status, 200);
    assert.equal(update.mock.calls[0].arguments[0], USER_ID);
    assert.deepEqual(update.mock.calls[0].arguments[1], { cart: [{ product: P1, qty: 2 }] });
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].id, P1);
    assert.equal(res.body.items[0].qty, 2);
    assert.equal(res.body.items[0].image, `https://img/${P1}`);
  });

  test('POST /api/users/wishlist/merge combines saved and browser wishlists', async () => {
    mock.method(User, 'findById', () => ({ select: () => ({ lean: async () => ({ wishlist: [P1] }) }) }));
    mock.method(Product, 'find', (filter) => ({ select: async () => filter._id.$in.map((id) => ({ _id: id })) }));
    const update = mock.method(User, 'findByIdAndUpdate', (id, change) => ({
      select: () => ({ populate: async () => ({ wishlist: change.wishlist.map((p) => product(p, 'Thing')) }) }),
    }));

    const res = await request(app).post('/api/users/wishlist/merge').set(auth).send({ productIds: [P2, P1] });

    assert.equal(res.status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[1], { wishlist: [P1, P2] });
    assert.deepEqual(res.body.items.map((i) => i.id), [P1, P2]);
  });
});
