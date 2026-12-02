// AI listing assistant: input validation, output clean-up and failure handling.
// The Claude client is replaced with a fake, so no API key or network is needed.
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
delete process.env.ANTHROPIC_API_KEY;

const { default: app } = await import('../src/app.js');
const { setAIClient } = await import('../src/services/aiService.js');
const { parseImageDataUrl } = await import('../src/controllers/aiController.js');

const auth = { Authorization: `Bearer ${jwt.sign({ userId: '64b000000000000000000001' }, process.env.JWT_SECRET)}` };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const draft = {
  title: 'Apple iPhone 13, 128 GB, Midnight',
  description: 'Lightly used iPhone 13. Screen has no visible scratches.',
  category: 'Electronics',
  condition: 'Like New',
  keyFeatures: ['128 GB storage', 'Dual camera', '', 'A15 Bionic', 'Face ID', '5G', 'Extra'],
  priceMin: 42000.4,
  priceMax: 36000,
  suggestedPrice: 50000,
  priceReasoning: 'Used iPhone 13 units sell for this range.',
  confidence: 'high',
};

const fakeClient = (respond) => {
  const calls = [];
  return {
    calls,
    beta: { messages: { parse: async (params) => { calls.push(params); return respond(params); } } },
  };
};

afterEach(() => setAIClient(null));

describe('image input', () => {
  test('accepts a base64 image data URL', () => {
    const { mediaType, imageBase64 } = parseImageDataUrl(PNG);
    assert.equal(mediaType, 'image/png');
    assert.ok(imageBase64.startsWith('iVBOR'));
  });

  test('rejects other files and plain URLs', () => {
    assert.throws(() => parseImageDataUrl('data:image/svg+xml;base64,PHN2Zz4='), /JPG, PNG/);
    assert.throws(() => parseImageDataUrl('https://example.com/a.png'), /data URL/);
    assert.throws(() => parseImageDataUrl(undefined), /required/);
  });

  test('rejects images over 4 MB', () => {
    const big = 'data:image/jpeg;base64,' + 'A'.repeat(6 * 1024 * 1024);
    assert.throws(() => parseImageDataUrl(big), (e) => e.status === 413);
  });
});

describe('GET /api/ai/status', () => {
  test('is off without an API key', async () => {
    const res = await request(app).get('/api/ai/status');
    assert.deepEqual(res.body, { success: true, enabled: false });
  });
});

describe('POST /api/ai/listing-draft', () => {
  test('needs a signed-in user', async () => {
    const res = await request(app).post('/api/ai/listing-draft').send({ image: PNG });
    assert.equal(res.status, 401);
  });

  test('returns 503 when AI is not configured', async () => {
    const res = await request(app).post('/api/ai/listing-draft').set(auth).send({ image: PNG });
    assert.equal(res.status, 503);
  });

  test('sends the photo and note, and tidies the draft', async () => {
    const fake = fakeClient(() => ({ stop_reason: 'end_turn', parsed_output: draft }));
    setAIClient(fake);

    const res = await request(app)
      .post('/api/ai/listing-draft')
      .set(auth)
      .send({ image: PNG, note: '  bought in 2023, box included  ' });

    assert.equal(res.status, 200);
    const out = res.body.draft;
    // min/max swapped back into order, rounded, and the suggested price kept inside the range
    assert.equal(out.priceMin, 36000);
    assert.equal(out.priceMax, 42000);
    assert.equal(out.suggestedPrice, 42000);
    // empty features dropped, at most 6 kept
    assert.equal(out.keyFeatures.length, 6);
    assert.ok(!out.keyFeatures.includes(''));

    const params = fake.calls[0];
    const [image, text] = params.messages[0].content;
    assert.equal(image.source.media_type, 'image/png');
    assert.match(text.text, /<note>bought in 2023, box included<\/note>/);
    assert.equal(params.output_config.effort, 'low');
  });

  test('a refusal becomes a friendly 422', async () => {
    setAIClient(fakeClient(() => ({ stop_reason: 'refusal', parsed_output: null })));
    const res = await request(app).post('/api/ai/listing-draft').set(auth).send({ image: PNG });
    assert.equal(res.status, 422);
    assert.match(res.body.message, /fill in the details yourself/);
  });

  test('provider errors never leak details', async () => {
    setAIClient(fakeClient(() => { throw new Error('socket hang up at 10.0.0.3 key=sk-ant-secret'); }));
    const res = await request(app).post('/api/ai/listing-draft').set(auth).send({ image: PNG });
    assert.equal(res.status, 502);
    assert.ok(!JSON.stringify(res.body).includes('sk-ant'));
  });

  test('rejects a missing image before calling the AI', async () => {
    const fake = fakeClient(() => ({ stop_reason: 'end_turn', parsed_output: draft }));
    setAIClient(fake);
    const res = await request(app).post('/api/ai/listing-draft').set(auth).send({ note: 'hi' });
    assert.equal(res.status, 400);
    assert.equal(fake.calls.length, 0);
  });
});
