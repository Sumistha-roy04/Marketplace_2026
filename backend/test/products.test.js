import { test, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
const { default: app } = await import('../src/app.js');
const { default: Product } = await import('../src/models/Product.js');
const { buildProductFilter, parseListOptions } = await import('../src/controllers/productController.js');

afterEach(() => mock.restoreAll());

test('filter: only active listings, category is exact and case-insensitive', () => {
  const f = buildProductFilter({ category: 'electronics', status: 'archived' });
  assert.equal(f.status, 'active', 'clients cannot ask for hidden listings');
  assert.ok(f.category.test('Electronics'));
  assert.ok(!f.category.test('Consumer Electronics'));
});

test('filter: "All" category adds no category filter', () => {
  assert.equal(buildProductFilter({ category: 'All' }).category, undefined);
});

test('filter: search is a partial match and regex characters are escaped', () => {
  const f = buildProductFilter({ search: 'iph' });
  assert.ok(f.$or[0].title.test('iPhone 13'));
  const evil = buildProductFilter({ search: '.*(' });
  assert.ok(!evil.$or[0].title.test('anything'), 'special characters are matched literally');
});

test('filter: invalid or negative prices are ignored', () => {
  assert.deepEqual(buildProductFilter({ minPrice: '500', maxPrice: 'abc' }).price, { $gte: 500 });
  assert.equal(buildProductFilter({ minPrice: '-5' }).price, undefined);
});

test('pagination: page and limit are clamped', () => {
  assert.deepEqual(
    { ...parseListOptions({ page: '0', limit: '1000' }), sort: undefined },
    { page: 1, limit: 48, skip: 0, sort: undefined }
  );
  assert.equal(parseListOptions({ page: '3', limit: '10' }).skip, 20);
  assert.deepEqual(parseListOptions({ sort: 'nonsense' }).sort, { createdAt: -1, _id: -1 });
});

test('GET /api/products returns one page plus paging info', async () => {
  const docs = Array.from({ length: 12 }, (_, i) => new Product({ title: `Item ${i}`, price: i, category: 'Books', description: 'x', stock: 1, seller: '64b000000000000000000001' }));
  let chain;
  const find = mock.method(Product, 'find', (filter) => {
    chain = { filter, sort: (s) => { chain.sortArg = s; return chain; }, skip: (n) => { chain.skipArg = n; return chain; }, limit: async (n) => { chain.limitArg = n; return docs; }, populate: () => chain };
    return chain;
  });
  mock.method(Product, 'countDocuments', async () => 30);

  const res = await request(app).get('/api/products?page=2&limit=12&sort=price_asc&category=Books');
  assert.equal(res.status, 200);
  assert.equal(find.mock.callCount(), 1);
  assert.equal(chain.skipArg, 12);
  assert.equal(chain.limitArg, 12);
  assert.deepEqual(chain.sortArg, { price: 1, _id: 1 });
  assert.equal(res.body.products.length, 12);
  assert.equal(res.body.total, 30);
  assert.equal(res.body.totalPages, 3);
  assert.equal(res.body.hasMore, true);
});
