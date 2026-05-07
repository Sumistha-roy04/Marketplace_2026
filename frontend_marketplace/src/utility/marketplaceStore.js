const CART_KEY = "marketplace_cart_items";
const WISHLIST_KEY = "marketplace_wishlist_items";
const ADDRESSES_KEY = "marketplace_addresses";
const PRODUCTS_KEY = "marketplace_products";
const STORE_EVENT = "marketplace:store-updated";

/**
 * Local marketplace store helpers
 * -----------------------------
 * Small utility module that manages lightweight application state in
 * `localStorage` (cart, wishlist, addresses, and posted products).
 *
 * Design notes:
 * - Stored items are intentionally compacted to avoid localStorage quota
 *   issues (large base64 images are stripped when possible).
 * - These helpers are synchronous and simple; they emit a DOM CustomEvent
 *   so UI components can subscribe and refresh.
 */

function isBrowser() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readList(key) {
  if (!isBrowser()) return [];

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeList(key, list) {
  if (!isBrowser()) return;

  window.localStorage.setItem(key, JSON.stringify(list));
}

function emitStoreUpdate() {
  if (!isBrowser()) return;

  window.dispatchEvent(new CustomEvent(STORE_EVENT));
}

function parsePrice(value) {
  if (typeof value === "number") return value;

  const normalized = String(value ?? "").replace(/[^0-9.]/g, "");
  const numeric = Number.parseFloat(normalized);
  return Number.isNaN(numeric) ? 0 : numeric;
}

function readProducts() {
  return readList(PRODUCTS_KEY);
}

function writeProducts(list) {
  writeList(PRODUCTS_KEY, list);
}

function normalizeProduct(product) {
  return {
    id: product?.id ?? `${product?.title ?? "product"}-${Date.now()}`,
    title: product?.title ?? product?.name ?? "Untitled product",
    price: parsePrice(product?.price),
    image: product?.image ?? product?.photos?.[0] ?? "",
    photos: Array.isArray(product?.photos) ? product.photos : [],
    location: product?.location ?? "",
    description: product?.description ?? "",
    category: product?.category ?? "General",
    time: product?.time ?? "Just now",
    condition: product?.condition ?? "Good",
    featured: Boolean(product?.featured),
    specs: product?.specs ?? {},
    features: Array.isArray(product?.features) ? product.features : [],
    seller:
      product?.seller?.personalDetails?.name ??
      product?.seller?.communityDetails?.name ??
      "Marketplace Seller",
  };
}

// Create a compact representation safe for localStorage (strips large fields like full photos)
function compactForStorage(item) {
  if (!item) return item;

  const compact = {
    id: item.id,
    title: item.title,
    price: Number(item.price) || 0,
    // Avoid storing large base64 images; keep only a thumbnail URL if present and not a data URI
    // If image is a data URI but small enough, keep it as a thumbnail; otherwise drop it to prevent quota errors
    image: (() => {
      try {
        if (typeof item.image !== 'string') return '';
        if (!item.image.startsWith('data:')) return item.image;
        // data URI length threshold (50 KB)
        if (item.image.length <= 50 * 1024) return item.image;
        return '';
      } catch {
        return '';
      }
    })(),
    location: item.location || '',
    // qty may be undefined for posted products; include when present
  };

  if (item.qty !== undefined) compact.qty = item.qty;

  return compact;
}

export function getPostedProducts() {
  return readProducts();
}

export function addPostedProduct(product) {
  const item = normalizeProduct(product);
  // Store a compact version to avoid saving large photos/data URIs in localStorage
  const compact = compactForStorage(item);
  const next = [compact, ...readProducts().filter((entry) => String(entry.id) !== String(item.id))];
  writeProducts(next);
  emitStoreUpdate();
  return item;
}

export function getMarketplaceProducts(baseProducts = []) {
  const postedProducts = readProducts();
  const combined = [...postedProducts, ...baseProducts];

  return combined.filter(
    (item, index, list) => index === list.findIndex((candidate) => String(candidate.id) === String(item.id))
  );
}

export function getCartItems() {
  return readList(CART_KEY);
}

export function clearCartItems() {
  if (!isBrowser()) return;

  window.localStorage.removeItem(CART_KEY);
  emitStoreUpdate();
}

export function getWishlistItems() {
  return readList(WISHLIST_KEY);
}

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

export async function addToCart(product) {
  const item = normalizeProduct(product);

  // 🟡 LOCAL (your existing logic)
  const cart = getCartItems();
  const existing = cart.find((entry) => String(entry.id) === String(item.id));

  const next = existing
    ? cart.map((entry) =>
        String(entry.id) === String(item.id)
          ? { ...entry, qty: (entry.qty ?? 1) + 1 }
          : entry
      )
    : [...cart, { ...item, qty: 1 }];
  // Store compact cart entries to avoid exceeding localStorage quota (strip full photos)
  try {
    const compactNext = next.map((entry) => compactForStorage(entry));
    writeList(CART_KEY, compactNext);
  } catch (err) {
    // Fallback: attempt to write without photos by mapping manually
    try {
      const fallback = next.map((entry) => ({ id: entry.id, title: entry.title, price: Number(entry.price) || 0, qty: entry.qty || 1 }));
      writeList(CART_KEY, fallback);
    } catch (e) {
      console.error('Failed to write cart to localStorage', e);
    }
  }
  emitStoreUpdate();

}

export function addToWishlist(product) {
  const item = normalizeProduct(product);
  const wishlist = getWishlistItems();

  const alreadyExists = wishlist.some((entry) => String(entry.id) === String(item.id));
  if (alreadyExists) return;

  writeList(WISHLIST_KEY, [item, ...wishlist]);
  emitStoreUpdate();
}

export function updateCartQty(id, delta) {
  const next = getCartItems()
    .map((item) =>
      String(item.id) === String(id)
        ? { ...item, qty: Math.max(0, (item.qty ?? 1) + delta) }
        : item
    )
    .filter((item) => item.qty > 0);

  writeList(CART_KEY, next);
  emitStoreUpdate();
}

export function removeFromCart(id) {
  const next = getCartItems().filter((item) => String(item.id) !== String(id));
  writeList(CART_KEY, next);
  emitStoreUpdate();
}

export function removeFromWishlist(id) {
  const next = getWishlistItems().filter((item) => String(item.id) !== String(id));
  writeList(WISHLIST_KEY, next);
  emitStoreUpdate();
}

export function moveWishlistToCart(id) {
  const wishlist = getWishlistItems();
  const selected = wishlist.find((item) => String(item.id) === String(id));

  if (!selected) return;

  addToCart(selected);
  removeFromWishlist(id);
}

export function subscribeMarketplaceStore(onChange) {
  if (!isBrowser()) {
    return () => {};
  }

  const handler = () => onChange();
  window.addEventListener(STORE_EVENT, handler);

  return () => {
    window.removeEventListener(STORE_EVENT, handler);
  };
}
