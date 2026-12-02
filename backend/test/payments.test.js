// Razorpay payments: server-side pricing, signature checks and webhook handling.
// Razorpay's API and the database are mocked; no real keys are used.
import { test, describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: Product } = await import('../src/models/Product.js');
const { isValidPaymentSignature, isValidWebhookSignature, markOrderPaid } = await import(
  '../src/controllers/paymentController.js'
);

const BUYER = '64b000000000000000000001';
const OTHER = '64b000000000000000000009';
const PRODUCT = '64b0000000000000000000a1';
const ORDER = '64b0000000000000000000b1';
const SECRET = 'test_key_secret';
const WEBHOOK_SECRET = 'test_webhook_secret';
const auth = (id) => ({ Authorization: `Bearer ${jwt.sign({ userId: id }, process.env.JWT_SECRET)}` });
const sign = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

const product = { _id: PRODUCT, title: 'Camera', price: 40000, status: 'active', stock: 1, images: [{ url: 'https://img/cam' }] };

beforeEach(() => {
  process.env.RAZORPAY_KEY_ID = 'rzp_test_example';
  process.env.RAZORPAY_KEY_SECRET = SECRET;
  process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
});
afterEach(() => {
  mock.restoreAll();
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
});

describe('signatures', () => {
  test('accepts only the signature Razorpay would produce', () => {
    const ids = { razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1' };
    const good = sign(SECRET, 'order_1|pay_1');
    assert.equal(isValidPaymentSignature({ ...ids, signature: good }, SECRET), true);
    assert.equal(isValidPaymentSignature({ ...ids, signature: sign('wrong', 'order_1|pay_1') }, SECRET), false);
    assert.equal(isValidPaymentSignature({ ...ids, razorpayPaymentId: 'pay_2', signature: good }, SECRET), false);
    assert.equal(isValidPaymentSignature({ ...ids, signature: good }, ''), false);
  });

  test('webhook signatures cover the exact body', () => {
    const body = '{"event":"payment.captured"}';
    assert.equal(isValidWebhookSignature(body, sign(WEBHOOK_SECRET, body), WEBHOOK_SECRET), true);
    assert.equal(isValidWebhookSignature(body + ' ', sign(WEBHOOK_SECRET, body), WEBHOOK_SECRET), false);
  });
});

describe('GET /api/payments/config', () => {
  test('shows the public key id but never the secret', async () => {
    const res = await request(app).get('/api/payments/config');
    assert.deepEqual(res.body, { success: true, enabled: true, keyId: 'rzp_test_example', testMode: true });
    assert.ok(!JSON.stringify(res.body).includes(SECRET));
  });

  test('reports payments off when keys are missing', async () => {
    delete process.env.RAZORPAY_KEY_SECRET;
    const res = await request(app).get('/api/payments/config');
    assert.equal(res.body.enabled, false);
    assert.equal(res.body.keyId, null);
  });
});

describe('creating a payment', () => {
  test('charges the database price, not the price the browser sent', async () => {
    mock.method(Product, 'findById', async () => product);
    const razorpay = mock.method(globalThis, 'fetch', async () => ({
      ok: true,
      json: async () => ({ id: 'order_rzp_1', amount: 4220000, currency: 'INR' }),
    }));
    const create = mock.method(Order, 'create', async (doc) => ({ _id: ORDER, ...doc }));

    const res = await request(app)
      .post('/api/payments/razorpay/order')
      .set(auth(BUYER))
      .send({ items: [{ product: PRODUCT, quantity: 1, price: 1 }] });

    assert.equal(res.status, 201);
    // 40000 + 5% GST (2000) + platform fee 20, free delivery over 500
    assert.equal(res.body.totals.totalAmount, 42020);
    const sent = JSON.parse(razorpay.mock.calls[0].arguments[1].body);
    assert.equal(sent.amount, 4202000);
    assert.equal(sent.currency, 'INR');
    assert.equal(create.mock.calls[0].arguments[0].razorpayOrderId, 'order_rzp_1');
    assert.equal(create.mock.calls[0].arguments[0].paymentStatus, 'pending');
  });

  test('refuses items that are sold or out of stock', async () => {
    mock.method(Product, 'findById', async () => ({ ...product, status: 'sold' }));
    const res = await request(app).post('/api/payments/razorpay/order').set(auth(BUYER)).send({ items: [{ product: PRODUCT, quantity: 1 }] });
    assert.equal(res.status, 400);

    mock.restoreAll();
    mock.method(Product, 'findById', async () => product);
    const tooMany = await request(app).post('/api/payments/razorpay/order').set(auth(BUYER)).send({ items: [{ product: PRODUCT, quantity: 2 }] });
    assert.equal(tooMany.status, 400);
  });

  test('returns 503 when payments are not configured', async () => {
    delete process.env.RAZORPAY_KEY_ID;
    const res = await request(app).post('/api/payments/razorpay/order').set(auth(BUYER)).send({ items: [] });
    assert.equal(res.status, 503);
  });
});

describe('verifying a payment', () => {
  const order = { _id: ORDER, user: BUYER, razorpayOrderId: 'order_rzp_1' };

  test('a valid signature marks the order paid', async () => {
    mock.method(Order, 'findById', async () => order);
    const paid = mock.method(Order, 'findOneAndUpdate', async () => ({ ...order, items: [] }));

    const res = await request(app)
      .post('/api/payments/razorpay/verify')
      .set(auth(BUYER))
      .send({ orderId: ORDER, razorpayOrderId: 'order_rzp_1', razorpayPaymentId: 'pay_1', razorpaySignature: sign(SECRET, 'order_rzp_1|pay_1') });

    assert.equal(res.status, 200);
    assert.equal(paid.mock.calls[0].arguments[1].$set.paymentStatus, 'completed');
  });

  test('a forged signature is rejected and the order marked failed', async () => {
    mock.method(Order, 'findById', async () => order);
    const failed = mock.method(Order, 'updateOne', async () => ({}));
    const paid = mock.method(Order, 'findOneAndUpdate', async () => null);

    const res = await request(app)
      .post('/api/payments/razorpay/verify')
      .set(auth(BUYER))
      .send({ orderId: ORDER, razorpayOrderId: 'order_rzp_1', razorpayPaymentId: 'pay_1', razorpaySignature: 'deadbeef' });

    assert.equal(res.status, 400);
    assert.equal(paid.mock.callCount(), 0);
    assert.equal(failed.mock.calls[0].arguments[1].$set.paymentStatus, 'failed');
  });

  test("you can't verify someone else's order", async () => {
    mock.method(Order, 'findById', async () => order);
    const res = await request(app)
      .post('/api/payments/razorpay/verify')
      .set(auth(OTHER))
      .send({ orderId: ORDER, razorpayOrderId: 'order_rzp_1', razorpayPaymentId: 'pay_1', razorpaySignature: sign(SECRET, 'order_rzp_1|pay_1') });
    assert.equal(res.status, 404);
  });
});

describe('after payment', () => {
  test('sold items leave stock and sell out', async () => {
    mock.method(Order, 'findOneAndUpdate', async () => ({ _id: ORDER, items: [{ product: PRODUCT, quantity: 1 }] }));
    const stock = mock.method(Product, 'updateOne', async () => ({}));
    const soldOut = mock.method(Product, 'updateMany', async () => ({}));

    await markOrderPaid('order_rzp_1', 'pay_1');

    assert.deepEqual(stock.mock.calls[0].arguments[1], { $inc: { stock: -1 } });
    assert.deepEqual(soldOut.mock.calls[0].arguments[1], { $set: { status: 'sold' } });
  });

  test('paying twice does nothing the second time', async () => {
    mock.method(Order, 'findOneAndUpdate', async () => null);
    const stock = mock.method(Product, 'updateOne', async () => ({}));
    assert.equal(await markOrderPaid('order_rzp_1', 'pay_1'), null);
    assert.equal(stock.mock.callCount(), 0);
  });

  test('the webhook marks a captured payment as paid', async () => {
    const paid = mock.method(Order, 'findOneAndUpdate', async () => null);
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1', order_id: 'order_rzp_1' } } } });

    const res = await request(app)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', sign(WEBHOOK_SECRET, body))
      .send(body);

    assert.equal(res.status, 200);
    assert.equal(paid.mock.calls[0].arguments[0].razorpayOrderId, 'order_rzp_1');
  });

  test('the webhook rejects an unsigned request', async () => {
    const res = await request(app)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ event: 'payment.captured' }));
    assert.equal(res.status, 400);
  });
});
