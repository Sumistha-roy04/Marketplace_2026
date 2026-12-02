// Smart search: plain-English queries become catalogue filters.
// The Claude client is replaced with a fake, so no API key or network is needed.
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
delete process.env.ANTHROPIC_API_KEY;

const { default: app } = await import('../src/app.js');
const { setAIClient } = await import('../src/services/aiService.js');
const { buildProductFilter } = await import('../src/controllers/productController.js');

const intent = {
  keywords: ['Bicycle', 'cycle', ' bike ', 'cycle', '', 'mtb', 'gear', 'extra'],
  category: 'Hobbies',
  condition: null,
  minPrice: 9000,
  maxPrice: 3000.6,
  location: '  Pune ',
  sort: 'price_asc',
  summary: 'Cheap bicycles in Pune',
};

const fakeClient = (respond) => {
  const calls = [];
  return { calls, beta: { messages: { parse: async (params) => { calls.push(params); return respond(params); } } } };
};
const ok = (out = intent) => fakeClient(() => ({ stop_reason: 'end_turn', parsed_output: out }));

afterEach(() => setAIClient(null));

describe('GET /api/ai/status', () => {
  test('is off without an API key', async () => {
    const res = await request(app).get('/api/ai/status');
    assert.deepEqual(res.body, { success: true, enabled: false });
  });

  test('is on when a client is configured', async () => {
    setAIClient(ok());
    const res = await request(app).get('/api/ai/status');
    assert.equal(res.body.enabled, true);
  });
});

describe('POST /api/ai/search-intent', () => {
  test('returns 503 when AI is not configured', async () => {
    const res = await request(app).post('/api/ai/search-intent').send({ query: 'cheap cycle in pune' });
    assert.equal(res.status, 503);
  });

  test('validates the search text before calling the AI', async () => {
    const fake = ok();
    setAIClient(fake);
    assert.equal((await request(app).post('/api/ai/search-intent').send({})).status, 400);
    assert.equal((await request(app).post('/api/ai/search-intent').send({ query: 'x'.repeat(201) })).status, 400);
    assert.equal(fake.calls.length, 0);
  });

  test('turns the query into tidy filters', async () => {
    const fake = ok();
    setAIClient(fake);
    const res = await request(app).post('/api/ai/search-intent').send({ query: 'cheap cycle in pune under 9k' });

    assert.equal(res.status, 200);
    const out = res.body.intent;
    assert.deepEqual(out.keywords, ['bicycle', 'cycle', 'bike', 'mtb', 'gear']);
    // swapped back into order and rounded
    assert.equal(out.minPrice, 3001);
    assert.equal(out.maxPrice, 9000);
    assert.equal(out.location, 'Pune');
    assert.equal(out.category, 'Hobbies');
    assert.equal(out.cached, false);

    const params = fake.calls[0];
    assert.equal(params.messages[0].content, '<search>cheap cycle in pune under 9k</search>');
    assert.equal(params.output_config.effort, 'low');
  });

  test('repeat searches are served from the cache', async () => {
    const fake = ok();
    setAIClient(fake);
    await request(app).post('/api/ai/search-intent').send({ query: 'Cheap cycle  in Pune' });
    const again = await request(app).post('/api/ai/search-intent').send({ query: 'cheap cycle in pune' });
    assert.equal(again.body.intent.cached, true);
    assert.equal(fake.calls.length, 1);
  });

  test('a refusal becomes a 422 the page can fall back from', async () => {
    setAIClient(fakeClient(() => ({ stop_reason: 'refusal', parsed_output: null })));
    const res = await request(app).post('/api/ai/search-intent').send({ query: 'something odd' });
    assert.equal(res.status, 422);
  });

  test('provider errors never leak details', async () => {
    setAIClient(fakeClient(() => { throw new Error('connect ECONNREFUSED key=sk-ant-secret'); }));
    const res = await request(app).post('/api/ai/search-intent').send({ query: 'red sofa' });
    assert.equal(res.status, 502);
    assert.ok(!JSON.stringify(res.body).includes('sk-ant'));
  });
});

describe('keywords filter', () => {
  test('matches listings containing any keyword', () => {
    const f = buildProductFilter({ keywords: 'bike,bicycle' });
    const re = f.$or[0].title;
    assert.ok(re.test('Hero Bicycle 26in'));
    assert.ok(re.test('Mountain bike'));
    assert.ok(!re.test('Sofa set'));
  });

  test('escapes regex characters and caps the list', () => {
    const f = buildProductFilter({ keywords: '.*(,a,b,c,d,e,f' });
    assert.equal(f.$or[0].title.source, '\\.\\*\\(|a|b|c|d');
  });
});
