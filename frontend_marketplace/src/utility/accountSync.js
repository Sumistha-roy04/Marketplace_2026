// Keeps the browser's cart and wishlist in step with the logged-in account.
//  - After any cart/wishlist change in this browser, send the full list to the server (debounced).
//  - After login (and on page load when already logged in), merge the browser's lists
//    into the account and replace the local copies with the result.
//  - On logout, clear the local copies.
import { savedItemsAPI } from "../services/api.js";
import {
  clearSavedItems,
  getCartItems,
  getWishlistItems,
  replaceCartItems,
  replaceWishlistItems,
  subscribeMarketplaceStore,
} from "./marketplaceStore.js";

const PUSH_DELAY_MS = 600;
const timers = {};
let started = false;

const isLoggedIn = () => {
  try {
    return Boolean(localStorage.getItem("token"));
  } catch {
    return false;
  }
};

const pushers = {
  cart: () => savedItemsAPI.saveCart(getCartItems()),
  wishlist: () => savedItemsAPI.saveWishlist(getWishlistItems()),
};

function schedulePush(kind) {
  clearTimeout(timers[kind]);
  timers[kind] = setTimeout(() => {
    if (!isLoggedIn()) return;
    pushers[kind]().catch((err) => console.warn(`[Sync] Could not save ${kind}:`, err.message));
  }, PUSH_DELAY_MS);
}

// Call once when the app starts
export function startAccountSync() {
  if (started) return;
  started = true;
  subscribeMarketplaceStore(({ kind, source }) => {
    if (source === "user" && pushers[kind] && isLoggedIn()) schedulePush(kind);
  });
  if (isLoggedIn()) syncSavedItems();
}

// Merge this browser's lists into the account, then show the combined result
export async function syncSavedItems() {
  if (!isLoggedIn()) return;
  const [cart, wishlist] = await Promise.allSettled([
    savedItemsAPI.mergeCart(getCartItems()),
    savedItemsAPI.mergeWishlist(getWishlistItems()),
  ]);
  if (cart.status === "fulfilled") replaceCartItems(cart.value.data?.items);
  if (wishlist.status === "fulfilled") replaceWishlistItems(wishlist.value.data?.items);
}

export function clearLocalSavedItems() {
  Object.values(timers).forEach(clearTimeout);
  clearSavedItems();
}
