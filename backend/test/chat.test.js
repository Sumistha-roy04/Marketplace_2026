// Buyer–seller chat: REST rules plus a real Socket.IO round trip. Database calls are mocked.
import { test, describe, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { io as connect } from 'socket.io-client';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { initSocket } = await import('../src/realtime/socket.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: Conversation } = await import('../src/models/Conversation.js');
const { default: Message } = await import('../src/models/Message.js');
const { roleIn, cleanMessageText } = await import('../src/controllers/chatController.js');

const BUYER = '64b000000000000000000001';
const SELLER = '64b000000000000000000002';
const STRANGER = '64b000000000000000000003';
const PRODUCT = '64b0000000000000000000e1';
const CONVO = '64b0000000000000000000f1';
const token = (id) => jwt.sign({ userId: id }, process.env.JWT_SECRET);
const auth = (id) => ({ Authorization: `Bearer ${token(id)}` });
const convo = { _id: CONVO, buyer: BUYER, seller: SELLER, product: PRODUCT };

afterEach(() => mock.restoreAll());

describe('chat rules', () => {
  test('knows which side of the conversation a user is on', () => {
    assert.equal(roleIn(convo, BUYER), 'buyer');
    assert.equal(roleIn(convo, SELLER), 'seller');
    assert.equal(roleIn(convo, STRANGER), null);
  });

  test('rejects empty and overlong messages', () => {
    assert.equal(cleanMessageText('  hi  '), 'hi');
    assert.throws(() => cleanMessageText('   '), /empty/);
    assert.throws(() => cleanMessageText('x'.repeat(1001)), /1000/);
    assert.throws(() => cleanMessageText({ $gt: '' }), /required/);
  });

  test('chat routes need a login', async () => {
    const res = await request(app).get('/api/chats');
    assert.equal(res.status, 401);
  });

  test("a seller can't open a chat about their own listing", async () => {
    mock.method(Product, 'findById', () => ({ select: async () => ({ _id: PRODUCT, seller: SELLER }) }));
    const res = await request(app).post('/api/chats').set(auth(SELLER)).send({ productId: PRODUCT });
    assert.equal(res.status, 400);
  });

  test("someone outside the conversation can't read or send messages", async () => {
    mock.method(Conversation, 'findById', async () => convo);
    const read = await request(app).get(`/api/chats/${CONVO}/messages`).set(auth(STRANGER));
    assert.equal(read.status, 404);
    const send = await request(app).post(`/api/chats/${CONVO}/messages`).set(auth(STRANGER)).send({ text: 'hi' });
    assert.equal(send.status, 404);
  });

  test('sending a message bumps the other side’s unread count', async () => {
    mock.method(Conversation, 'findById', async () => convo);
    mock.method(Message, 'create', async (doc) => ({ _id: '64b0000000000000000000a9', createdAt: new Date(), ...doc }));
    const update = mock.method(Conversation, 'updateOne', async () => ({}));

    const res = await request(app).post(`/api/chats/${CONVO}/messages`).set(auth(BUYER)).send({ text: ' Is it still available? ' });

    assert.equal(res.status, 201);
    assert.equal(res.body.message.text, 'Is it still available?');
    assert.deepEqual(update.mock.calls[0].arguments[1].$inc, { unreadBySeller: 1 });
  });
});

describe('live delivery over Socket.IO', () => {
  test('the seller receives the buyer’s message instantly', async () => {
    const server = http.createServer(app);
    initSocket(server, ['http://localhost:5173']);
    await new Promise((resolve) => server.listen(0, resolve));
    const url = `http://localhost:${server.address().port}`;

    const seller = connect(url, { auth: { token: token(SELLER) }, transports: ['websocket'] });
    try {
      await new Promise((resolve, reject) => {
        seller.on('connect', resolve);
        seller.on('connect_error', reject);
      });
      const received = new Promise((resolve) => seller.on('message', resolve));

      mock.method(Conversation, 'findById', async () => convo);
      mock.method(Message, 'create', async (doc) => ({ _id: '64b0000000000000000000a9', createdAt: new Date(), ...doc }));
      mock.method(Conversation, 'updateOne', async () => ({}));
      await request(url).post(`/api/chats/${CONVO}/messages`).set(auth(BUYER)).send({ text: 'Hello!' }).expect(201);

      const msg = await received;
      assert.equal(msg.text, 'Hello!');
      assert.equal(msg.sender, BUYER);
    } finally {
      seller.close();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test('a socket without a valid token is refused', async () => {
    const server = http.createServer(app);
    initSocket(server, []);
    await new Promise((resolve) => server.listen(0, resolve));
    const client = connect(`http://localhost:${server.address().port}`, { auth: { token: 'bad' }, transports: ['websocket'], reconnection: false });
    try {
      const err = await new Promise((resolve) => client.on('connect_error', resolve));
      assert.equal(err.message, 'Unauthorized');
    } finally {
      client.close();
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
