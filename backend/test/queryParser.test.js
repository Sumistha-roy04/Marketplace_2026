// The free smart-search parser: prices, places, condition, sort and item words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQueryLocally as parse } from '../src/services/queryParser.js';

test('understands Indian price words', () => {
  assert.equal(parse('bike under 2 lakh').maxPrice, 200000);
  assert.equal(parse('phone below 15k').maxPrice, 15000);
  assert.equal(parse('car under 1.5 lakh').maxPrice, 150000);
  assert.equal(parse('ps5 over rs 30,000').minPrice, 30000);
  assert.equal(parse('villa under 2 crore').maxPrice, 20000000);
  const range = parse('sofa 10-20k');
  assert.deepEqual([range.minPrice, range.maxPrice], [10000, 20000]);
  const between = parse('flat between 20k and 40k');
  assert.deepEqual([between.minPrice, between.maxPrice], [20000, 40000]);
  const around = parse('guitar around 8000');
  assert.deepEqual([around.minPrice, around.maxPrice], [6400, 9600]);
});

test('finds the city, including old names', () => {
  assert.equal(parse('iphone in pune').location, 'Pune');
  assert.equal(parse('2 bhk flat bangalore').location, 'Bengaluru');
  assert.equal(parse('laptop near gurgaon').location, 'Gurugram');
  assert.equal(parse('red sofa').location, null);
});

test('maps item words to a category and synonyms', () => {
  const phone = parse('cheap mobile');
  assert.equal(phone.category, 'Electronics');
  assert.ok(phone.keywords.includes('iphone'));
  // "bike" could be a bicycle or a motorcycle, so no category is forced
  const bike = parse('bike under 50k');
  assert.equal(bike.category, null);
  assert.ok(bike.keywords.includes('bicycle') && bike.keywords.includes('motorcycle'));
  assert.equal(parse('frontend developer internship').category, 'Jobs');
});

test('reads condition and sort words', () => {
  assert.equal(parse('brand new guitar').condition, 'New');
  assert.equal(parse('barely used macbook').condition, 'Like New');
  assert.equal(parse('cheapest laptop').sort, 'price_asc');
  assert.equal(parse('latest phones').sort, 'newest');
  assert.equal(parse('premium watch').sort, 'price_desc');
});

test('unknown words become plain keywords', () => {
  const r = parse('royal enfield classic');
  assert.deepEqual(r.keywords, ['royal', 'enfield', 'classic']);
  assert.equal(r.category, null);
});

test('writes a short summary', () => {
  assert.equal(parse('cheap bike under 2 lakh in pune').summary, 'Bike under ₹2,00,000 in Pune, cheapest first');
});

test('never returns more than 5 keywords', () => {
  assert.ok(parse('phone laptop sofa guitar watch bag shoes').keywords.length <= 5);
});

test('summary keeps brand spelling', () => {
  assert.match(parse('iphone under 40k').summary, /^iPhone under ₹40,000/);
});
