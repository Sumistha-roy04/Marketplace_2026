// Free, offline smart search. Turns "cheap bike under 2 lakh in pune" into the same
// filters the AI returns, using rules instead of a model. Used when no AI key is set,
// and as the fallback if the AI call fails.

// word -> { category (only when unambiguous), synonyms to also match }
const VOCAB = [
  { words: ['bike', 'bikes'], synonyms: ['bike', 'bicycle', 'cycle', 'motorcycle', 'motorbike'] },
  { words: ['motorcycle', 'motorbike', 'scooter', 'scooty'], category: 'Vehicles', synonyms: ['motorcycle', 'motorbike', 'bike', 'scooter', 'enfield', 'ducati'] },
  { words: ['cycle', 'bicycle', 'cycles', 'bicycles'], synonyms: ['bicycle', 'cycle', 'bike'] },
  { words: ['car', 'cars', 'sedan', 'suv', 'hatchback'], category: 'Vehicles', synonyms: ['car', 'sedan', 'suv', 'hatchback'] },
  { words: ['phone', 'phones', 'mobile', 'mobiles', 'smartphone', 'smartphones'], category: 'Electronics', synonyms: ['phone', 'iphone', 'samsung', 'pixel', 'oneplus', 'mobile'] },
  { words: ['iphone', 'iphones'], category: 'Electronics', synonyms: ['iphone'] },
  { words: ['laptop', 'laptops', 'notebook', 'macbook'], category: 'Electronics', synonyms: ['laptop', 'macbook', 'notebook', 'xps', 'thinkpad'] },
  { words: ['tv', 'television', 'tvs'], category: 'Electronics', synonyms: ['tv', 'television'] },
  { words: ['headphones', 'headphone', 'earphones', 'earbuds'], category: 'Electronics', synonyms: ['headphones', 'earphones', 'earbuds', 'wh-1000'] },
  { words: ['camera', 'cameras', 'lens', 'dslr'], category: 'Electronics', synonyms: ['camera', 'lens', 'dslr', 'canon', 'nikon', 'sony'] },
  { words: ['sofa', 'sofas', 'couch'], category: 'Furniture', synonyms: ['sofa', 'couch', 'seater'] },
  { words: ['bed', 'beds', 'mattress'], category: 'Furniture', synonyms: ['bed', 'mattress'] },
  { words: ['table', 'desk', 'chair', 'chairs', 'stool', 'stools'], category: 'Furniture', synonyms: ['table', 'desk', 'chair', 'stool'] },
  { words: ['flat', 'flats', 'apartment', 'apartments', 'house', 'villa', 'bhk', 'room', 'office'], category: 'Property', synonyms: ['apartment', 'flat', 'bhk', 'villa', 'house', 'office'] },
  { words: ['job', 'jobs', 'internship', 'intern', 'developer', 'vacancy'], category: 'Jobs', synonyms: ['job', 'intern', 'developer', 'engineer'] },
  { words: ['book', 'books', 'novel', 'novels', 'textbook'], category: 'Books', synonyms: ['book', 'novel', 'textbook'] },
  { words: ['shoes', 'shoe', 'sneakers', 'sneaker'], category: 'Fashion', synonyms: ['shoes', 'sneakers', 'nike', 'adidas'] },
  { words: ['jacket', 'jackets', 'coat', 'hoodie'], category: 'Fashion', synonyms: ['jacket', 'coat', 'hoodie'] },
  { words: ['dress', 'dresses', 'shirt', 'shirts', 'tshirt', 'kurta', 'saree'], category: 'Fashion', synonyms: ['dress', 'shirt', 'kurta', 'saree'] },
  { words: ['bag', 'bags', 'handbag', 'handbags', 'purse', 'backpack'], category: 'Fashion', synonyms: ['bag', 'handbag', 'purse', 'backpack'] },
  { words: ['watch', 'watches', 'smartwatch'], category: 'Fashion', synonyms: ['watch', 'smartwatch'] },
  { words: ['guitar', 'guitars', 'piano', 'keyboard'], category: 'Hobbies', synonyms: ['guitar', 'piano', 'keyboard'] },
  { words: ['ps5', 'playstation', 'xbox', 'console', 'gaming'], category: 'Hobbies', synonyms: ['playstation', 'ps5', 'xbox', 'console'] },
  { words: ['gym', 'dumbbell', 'dumbbells', 'treadmill'], category: 'Hobbies', synonyms: ['gym', 'dumbbell', 'barbell', 'treadmill'] },
];
const VOCAB_BY_WORD = new Map(VOCAB.flatMap((entry) => entry.words.map((w) => [w, entry])));

const CITIES = [
  'mumbai', 'delhi', 'new delhi', 'bengaluru', 'bangalore', 'hyderabad', 'chennai', 'kolkata', 'pune', 'ahmedabad',
  'jaipur', 'surat', 'lucknow', 'kanpur', 'nagpur', 'indore', 'bhopal', 'patna', 'vadodara', 'ludhiana', 'agra',
  'nashik', 'noida', 'gurugram', 'gurgaon', 'faridabad', 'ghaziabad', 'chandigarh', 'coimbatore', 'kochi', 'thane',
  'bhubaneswar', 'visakhapatnam', 'vijayawada', 'mysuru', 'mysore', 'guwahati', 'ranchi', 'dehradun', 'goa',
  'thiruvananthapuram', 'madurai', 'raipur', 'jodhpur', 'udaipur', 'amritsar', 'varanasi', 'siliguri', 'durgapur',
];
const CITY_ALIASES = { bangalore: 'Bengaluru', gurgaon: 'Gurugram', mysore: 'Mysuru', 'new delhi': 'Delhi' };

const STOPWORDS = new Set(
  ('a an the for in near around at with and or of to on my me i want need looking buy buying sell selling ' +
    'under below less than upto up above over more between from rs inr rupees price priced cheap cheapest budget ' +
    'affordable low lowest latest newest recent new used second hand secondhand old good condition expensive ' +
    'premium costliest best top some any please show find search mint barely sealed unused unopened like brand almost just listed').split(' ')
);

const UNITS = { k: 1e3, thousand: 1e3, l: 1e5, lac: 1e5, lacs: 1e5, lakh: 1e5, lakhs: 1e5, cr: 1e7, crore: 1e7, crores: 1e7 };
const AMOUNT = String.raw`(?:₹|rs\.?|inr)?\s*(\d+(?:[.,]\d+)*)\s*(k|thousand|lakhs?|lacs?|l|crores?|cr)?\b`;

const toRupees = (num, unit) => {
  const n = Number(String(num).replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  return Math.round(n * (unit ? UNITS[unit.toLowerCase()] || 1 : 1));
};

const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
// Brand names keep their own spelling in the summary ("iPhone", not "Iphone")
const BRAND_CASE = { iphone: 'iPhone', ipad: 'iPad', macbook: 'MacBook', airpods: 'AirPods', ps5: 'PS5', tv: 'TV' };
const titleCase = (s) => s.replace(/\b\w+/g, (w) => BRAND_CASE[w.toLowerCase()] || w[0].toUpperCase() + w.slice(1));

const findPrice = (text) => {
  let m = new RegExp(String.raw`\bbetween\s+${AMOUNT}\s*(?:and|-|to)\s*${AMOUNT}`, 'i').exec(text)
    || new RegExp(String.raw`${AMOUNT}\s*(?:-|to)\s*${AMOUNT}`, 'i').exec(text);
  if (m) {
    // "10-20k": the unit on the second number applies to both
    const hi = toRupees(m[3], m[4]);
    const lo = toRupees(m[1], m[2] || m[4]);
    return { minPrice: Math.min(lo, hi), maxPrice: Math.max(lo, hi), match: m[0] };
  }
  m = new RegExp(String.raw`\b(?:under|below|less than|upto|up to|max|within|<)\s*${AMOUNT}`, 'i').exec(text);
  if (m) return { maxPrice: toRupees(m[1], m[2]), match: m[0] };
  m = new RegExp(String.raw`\b(?:above|over|more than|min|at least|>)\s*${AMOUNT}`, 'i').exec(text);
  if (m) return { minPrice: toRupees(m[1], m[2]), match: m[0] };
  m = new RegExp(String.raw`\b(?:around|about|approx|approximately|near|~)\s*${AMOUNT}`, 'i').exec(text);
  if (m && (m[2] || Number(m[1].replace(/,/g, '')) >= 100)) {
    const mid = toRupees(m[1], m[2]);
    return { minPrice: Math.round(mid * 0.8), maxPrice: Math.round(mid * 1.2), match: m[0] };
  }
  return { match: '' };
};

const findCity = (text) => {
  const lower = text.toLowerCase();
  for (const city of CITIES) {
    if (new RegExp(String.raw`\b${city}\b`).test(lower)) return { location: CITY_ALIASES[city] || titleCase(city), match: city };
  }
  return { location: null, match: '' };
};

export const parseQueryLocally = (query) => {
  let text = String(query).toLowerCase().replace(/\s+/g, ' ').trim();

  const price = findPrice(text);
  text = text.replace(price.match.toLowerCase(), ' ');
  const city = findCity(text);
  if (city.match) text = text.replace(new RegExp(String.raw`\b(?:in|near|around|at)?\s*${city.match}\b`), ' ');

  let condition = null;
  if (/\b(brand new|sealed|unused|unopened)\b/.test(text)) condition = 'New';
  else if (/\b(like new|mint|barely used|almost new)\b/.test(text)) condition = 'Like New';

  let sort = null;
  if (/\b(cheap|cheapest|budget|affordable|lowest price)\b/.test(text)) sort = 'price_asc';
  else if (/\b(latest|newest|recent|just listed)\b/.test(text)) sort = 'newest';
  else if (/\b(expensive|premium|costliest|luxury)\b/.test(text)) sort = 'price_desc';

  const tokens = (text.match(/[a-z0-9][a-z0-9+\-]*/g) || []).filter((t) => !STOPWORDS.has(t) && !/^\d+$/.test(t) && t.length > 1);
  // Known item words expand to their synonyms; other words (colours, brands) are only used
  // when no known item word was found, because the keyword filter matches ANY word.
  let category = null;
  const matched = [];
  const synonyms = [];
  for (const token of tokens) {
    const entry = VOCAB_BY_WORD.get(token);
    if (!entry) continue;
    matched.push(token);
    if (entry.category && !category) category = entry.category;
    synonyms.push(...entry.synonyms);
  }
  const keywords = matched.length ? synonyms : tokens.map((t) => (t.length > 3 ? t.replace(/s$/, '') : t));
  const unique = [...new Set(keywords)].slice(0, 5);

  const what = matched[0] ? titleCase(matched[0]) : tokens.length ? titleCase(tokens.join(' ')) : category || 'Listings';
  const parts = [what];
  if (condition) parts.unshift(condition);
  if (price.minPrice != null && price.maxPrice != null) parts.push(`${inr(price.minPrice)} to ${inr(price.maxPrice)}`);
  else if (price.maxPrice != null) parts.push(`under ${inr(price.maxPrice)}`);
  else if (price.minPrice != null) parts.push(`over ${inr(price.minPrice)}`);
  if (city.location) parts.push(`in ${city.location}`);
  let summary = parts.join(' ');
  if (sort === 'price_asc') summary += ', cheapest first';
  if (sort === 'newest') summary += ', newest first';
  if (sort === 'price_desc') summary += ', priciest first';

  return {
    keywords: unique,
    category,
    condition,
    minPrice: price.minPrice ?? null,
    maxPrice: price.maxPrice ?? null,
    location: city.location,
    sort,
    summary,
  };
};
