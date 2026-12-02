// Smart search: turns "cheap cycle under 5k in pune" into catalogue filters using the AI,
// and quietly falls back to a normal keyword search if AI is off, slow or fails.
import { useEffect, useState } from "react";
import { aiAPI } from "../services/api.js";

let statusPromise = null;
const aiStatus = () => {
  if (!statusPromise) {
    statusPromise = aiAPI
      .getStatus()
      .then((res) => Boolean(res.data.enabled))
      .catch(() => false);
  }
  return statusPromise;
};

// Short keyword searches ("iphone") work fine without AI; only spend a call on real sentences
const NATURAL = /\b(under|below|less than|above|over|between|around|cheap|cheapest|budget|near|in|for|with|new|used|latest)\b|\d/i;
export const looksNatural = (q) => q.trim().split(/\s+/).length >= 3 || (q.trim().split(/\s+/).length >= 2 && NATURAL.test(q));

export const intentToFilters = (intent) => {
  const f = {};
  if (intent.keywords?.length) f.keywords = intent.keywords.join(",");
  if (intent.category) f.category = intent.category;
  if (intent.condition) f.condition = intent.condition;
  if (intent.minPrice != null) f.minPrice = intent.minPrice;
  if (intent.maxPrice != null) f.maxPrice = intent.maxPrice;
  if (intent.location) f.location = intent.location;
  if (intent.sort) f.sort = intent.sort;
  return f;
};

export function useSmartSearch(query, { exact = false } = {}) {
  const q = query.trim();
  const wantsAI = Boolean(q) && !exact && looksNatural(q);
  const [state, setState] = useState({ key: null, intent: null });

  useEffect(() => {
    if (!wantsAI) return undefined;
    let active = true;
    aiStatus()
      .then((enabled) => (enabled ? aiAPI.searchIntent(q).then((res) => res.data.intent) : null))
      .catch(() => null)
      .then((intent) => {
        if (active) setState({ key: q, intent });
      });
    return () => {
      active = false;
    };
  }, [q, wantsAI]);

  const resolved = !wantsAI || state.key === q;
  const intent = wantsAI && state.key === q ? state.intent : null;
  return { resolving: !resolved, intent };
}
