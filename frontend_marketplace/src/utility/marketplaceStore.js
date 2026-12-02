// Helper functions for marketplaceStore
const CART_KEY = 'marketplace_cart_items';
const WISHLIST_KEY = 'marketplace_wishlist_items';
const ADDRESSES_KEY = 'marketplace_addresses';
const PRODUCTS_KEY = 'marketplace_products';
const STORE_EVENT = 'marketplace:store-updated';

// Check if running in browser environment
function isBrowser() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

// Safe localStorage read
function readList(key) {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// Safe localStorage write
function writeList(key, list) {
  if (!isBrowser()) return;
  window.localStorage.setItem(key, JSON.stringify(list));
}

// Notify subscribers of state change
// kind says what changed ('cart', 'wishlist', ...); source is 'user' for a change made
// in this browser and 'server' when we're loading what the account already has.
function emitStoreUpdate(kind = 'other', source = 'user') {
  if (!isBrowser()) return;
  window.dispatchEvent(new CustomEvent(STORE_EVENT, { detail: { kind, source } }));
}

// Extract numeric price from string or number
function parsePrice(value) {
  if (typeof value === 'number') return value;
  const normalized = String(value ?? '').replace(/[^0-9.]/g, '');
  const numeric = Number.parseFloat(normalized);
  return Number.isNaN(numeric) ? 0 : numeric;
}

// Normalize product object to consistent schema
function normalizeProduct(product) {
  return {
    id: product?.id ?? `${product?.title ?? 'product'}-${Date.now()}`,
    title: product?.title ?? product?.name ?? 'Untitled product',
    price: parsePrice(product?.price),
    image: product?.image ?? product?.images?.[0]?.url ?? product?.photos?.[0] ?? '',
    photos: Array.isArray(product?.photos) ? product.photos : [],
    location: product?.location ?? '',
    description: product?.description ?? '',
    category: product?.category ?? 'General',
    time: product?.time ?? 'Just now',
    condition: product?.condition ?? 'Good',
    featured: Boolean(product?.featured),
    specs: product?.specs ?? {},
    features: Array.isArray(product?.features) ? product.features : [],
    seller: product?.seller?.personalDetails?.name ?? product?.seller?.communityDetails?.name ?? 'Marketplace Seller',
  };
}

// Compact product for storage (exclude large images)
function compactForStorage(item) {
  if (!item) return item;
  const compact = {
    id: item.id,
    title: item.title,
    price: Number(item.price) || 0,
    // Only store URL images, skip large data URIs (> 50KB)
    image: (() => {
      try {
        if (typeof item.image !== 'string') return '';
        if (!item.image.startsWith('data:')) return item.image;
        return item.image.length <= 50 * 1024 ? item.image : '';
      } catch {
        return '';
      }
    })(),
    location: item.location || '',
  };
  if (item.qty !== undefined) compact.qty = item.qty;
  return compact;
}

// Product management (posted by user)
export function getPostedProducts() {
  return readList(PRODUCTS_KEY);
}

export function addPostedProduct(product) {
  const item = normalizeProduct(product);
  const compact = compactForStorage(item);
  const next = [compact, ...readList(PRODUCTS_KEY).filter((e) => String(e.id) !== String(item.id))];
  writeList(PRODUCTS_KEY, next);
  emitStoreUpdate();
  return item;
}

// Merge posted products with marketplace products (dedup by id)
export function getMarketplaceProducts(baseProducts = []) {
  const posted = readList(PRODUCTS_KEY);
  const combined = [...posted, ...baseProducts];
  return combined.filter((item, idx, list) => idx === list.findIndex((c) => String(c.id) === String(item.id)));
}

// Cart management
export function getCartItems() {
  return readList(CART_KEY);
}

export function clearCartItems() {
  if (!isBrowser()) return;
  window.localStorage.removeItem(CART_KEY);
  emitStoreUpdate('cart');
}

export async function addToCart(product) {
  const item = normalizeProduct(product);
  const cart = getCartItems();
  const existing = cart.find((e) => String(e.id) === String(item.id));

  const next = existing
    ? cart.map((e) => (String(e.id) === String(item.id) ? { ...e, qty: (e.qty ?? 1) + 1 } : e))
    : [...cart, { ...item, qty: 1 }];

  try {
    const compact = next.map(compactForStorage);
    writeList(CART_KEY, compact);
  } catch {
    // Fallback: minimal cart without images
    try {
      const fallback = next.map((e) => ({ id: e.id, title: e.title, price: Number(e.price) || 0, qty: e.qty || 1 }));
      writeList(CART_KEY, fallback);
    } catch (e) {
      console.error('Failed to write cart', e);
    }
  }
  emitStoreUpdate('cart');
}

export function updateCartQty(id, delta) {
  const next = getCartItems()
    .map((item) => (String(item.id) === String(id) ? { ...item, qty: Math.max(0, (item.qty ?? 1) + delta) } : item))
    .filter((item) => item.qty > 0);
  writeList(CART_KEY, next);
  emitStoreUpdate('cart');
}

export function removeFromCart(id) {
  const next = getCartItems().filter((item) => String(item.id) !== String(id));
  writeList(CART_KEY, next);
  emitStoreUpdate('cart');
}

// Wishlist management
export function getWishlistItems() {
  return readList(WISHLIST_KEY);
}

export function addToWishlist(product) {
  const item = normalizeProduct(product);
  const wishlist = getWishlistItems();
  if (wishlist.some((e) => String(e.id) === String(item.id))) return;
  writeList(WISHLIST_KEY, [item, ...wishlist]);
  emitStoreUpdate('wishlist');
}

export function removeFromWishlist(id) {
  const next = getWishlistItems().filter((item) => String(item.id) !== String(id));
  writeList(WISHLIST_KEY, next);
  emitStoreUpdate('wishlist');
}

export function moveWishlistToCart(id) {
  const item = getWishlistItems().find((e) => String(e.id) === String(id));
  if (!item) return;
  addToCart(item);
  removeFromWishlist(id);
}

// Replace local copies with what the account has saved (no sync back to the server)
export function replaceCartItems(items) {
  writeList(CART_KEY, (Array.isArray(items) ? items : []).map(compactForStorage));
  emitStoreUpdate('cart', 'server');
}

export function replaceWishlistItems(items) {
  writeList(WISHLIST_KEY, Array.isArray(items) ? items : []);
  emitStoreUpdate('wishlist', 'server');
}

// On logout, so the next person on this device doesn't see someone else's cart
export function clearSavedItems() {
  if (!isBrowser()) return;
  window.localStorage.removeItem(CART_KEY);
  window.localStorage.removeItem(WISHLIST_KEY);
  emitStoreUpdate('cart', 'server');
  emitStoreUpdate('wishlist', 'server');
}

// Address management
export function getAddresses() {
  return readList(ADDRESSES_KEY);
}

export function addAddress(address) {
  const existing = getAddresses();
  const shouldDefault = existing.length === 0;
  const next = [{ ...address, isDefault: shouldDefault }, ...existing];
  writeList(ADDRESSES_KEY, next);
  emitStoreUpdate();
}

export function updateAddress(id, updated) {
  const next = getAddresses().map((a) => (String(a.id) === String(id) ? { ...a, ...updated } : a));
  writeList(ADDRESSES_KEY, next);
  emitStoreUpdate();
}

export function removeAddress(id) {
  const next = getAddresses().filter((a) => String(a.id) !== String(id));
  writeList(ADDRESSES_KEY, next);
  emitStoreUpdate();
}

export function setDefaultAddress(id) {
  const next = getAddresses().map((a) => ({ ...a, isDefault: String(a.id) === String(id) }));
  writeList(ADDRESSES_KEY, next);
  emitStoreUpdate();
}

// Subscribe to store updates
export function subscribeMarketplaceStore(onChange) {
  if (!isBrowser()) return () => {};
  const handler = (event) => onChange(event.detail || {});
  window.addEventListener(STORE_EVENT, handler);
  return () => window.removeEventListener(STORE_EVENT, handler);
}

