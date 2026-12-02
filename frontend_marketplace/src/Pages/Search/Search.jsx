// Search view
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useProductFeed } from "../../hooks/useProductFeed.js";
import { useSmartSearch, intentToFilters } from "../../hooks/useSmartSearch.js";
import { Sparkles, X } from "lucide-react";
import InfiniteScroll from "../../components/InfiniteScroll.jsx";
import ProductGridSkeleton from "../../components/ProductGridSkeleton.jsx";
import ProductCard from "../../components/ProductCard.jsx";
import Header from "../../components/Header.jsx";
import SavedSearchesWidget from "../../components/SavedSearchesWidget.jsx";
import { addSavedSearch, addToRecentlyViewed } from "../../utility/userTracking.js";


export default function Search() {

  const location = useLocation();
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(location.search);
  const queryFromUrl = urlParams.get("q") || "";
  const exact = urlParams.get("exact") === "1";
  const [searchQuery, setSearchQuery] = useState(queryFromUrl);

  // Setup component side effects
  useEffect(() => {
    // Save searches automatically for quick access later.
    if (queryFromUrl?.trim()) {
      addSavedSearch(queryFromUrl);
    }
  }, [queryFromUrl]);

  // Process form submission
  const handleSearchSubmit = (event) => {
    event.preventDefault();

    const trimmedQuery = searchQuery.trim();
    navigate(trimmedQuery ? `/search?q=${encodeURIComponent(trimmedQuery)}` : "/search");
  };

  // Keep the input in sync when the URL changes (back button, saved searches)
  useEffect(() => {
    setSearchQuery(queryFromUrl);
  }, [queryFromUrl]);

  // Sentences go through smart search first; plain keywords search directly
  const { resolving, intent } = useSmartSearch(queryFromUrl, { exact });
  // Filters the shopper removed from the AI's interpretation
  const [dropped, setDropped] = useState({ key: "", fields: [] });
  const droppedFields = useMemo(() => (dropped.key === queryFromUrl ? dropped.fields : []), [dropped, queryFromUrl]);

  const filters = useMemo(() => {
    if (intent) {
      const f = intentToFilters(intent);
      droppedFields.forEach((k) => {
        if (k === "price") {
          delete f.minPrice;
          delete f.maxPrice;
        } else delete f[k];
      });
      return f;
    }
    return queryFromUrl.trim() ? { search: queryFromUrl.trim() } : {};
  }, [intent, droppedFields, queryFromUrl]);
  const { products, total, hasMore, loading, error, loadMore, retry } = useProductFeed(filters, { skip: resolving });

  const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
  const chips = [];
  if (intent && !droppedFields.includes("category") && intent.category) chips.push(["category", intent.category]);
  if (intent && !droppedFields.includes("price") && (intent.minPrice != null || intent.maxPrice != null)) {
    chips.push([
      "price",
      intent.minPrice != null && intent.maxPrice != null
        ? `${inr(intent.minPrice)} – ${inr(intent.maxPrice)}`
        : intent.maxPrice != null
          ? `Under ${inr(intent.maxPrice)}`
          : `Over ${inr(intent.minPrice)}`,
    ]);
  }
  if (intent && !droppedFields.includes("location") && intent.location) chips.push(["location", intent.location]);
  if (intent && !droppedFields.includes("condition") && intent.condition) chips.push(["condition", intent.condition]);
  if (intent && !droppedFields.includes("sort") && intent.sort) {
    chips.push(["sort", { price_asc: "Lowest price first", price_desc: "Highest price first", newest: "Newest first" }[intent.sort]]);
  }
  const dropChip = (field) => setDropped({ key: queryFromUrl, fields: [...droppedFields, field] });
  const exactUrl = `/search?q=${encodeURIComponent(queryFromUrl)}&exact=1`;

  return (
    <div className="bg-slate-50 min-h-screen flex flex-col">
      <Header
        activePage="search"
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        onPostAdClick={() => navigate("/post-ad")}
      />

      <div className="max-w-6xl mx-auto p-4 md:p-10 w-full flex-1 grid grid-cols-1 md:grid-cols-4 gap-6">
        <aside className="md:col-span-1">
          <SavedSearchesWidget />
        </aside>

        <div className="md:col-span-3">
          <h2 className="mb-2 text-[1.45rem] font-semibold tracking-[-0.02em] text-slate-900">
            {queryFromUrl ? `Search results for "${queryFromUrl}"` : "All listings"}
          </h2>
          <p className="mb-4 text-sm text-slate-500">
            {resolving ? "Understanding your search…" : loading && products.length === 0 ? "Searching…" : `${total} ${total === 1 ? "result" : "results"}`}
          </p>

          {intent && (
            <div className="mb-8 rounded-xl border border-brand-200 bg-gradient-to-r from-brand-50 to-violet-50 p-4" aria-label="Smart search filters">
              <p className="flex items-center gap-2 text-sm font-semibold text-brand-800">
                <Sparkles size={16} /> Smart search: {intent.summary}
              </p>
              {chips.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {chips.map(([field, label]) => (
                    <span key={field} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
                      {label}
                      <button type="button" onClick={() => dropChip(field)} aria-label={`Remove ${label}`} className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => navigate(exactUrl)} className="mt-3 text-xs font-medium text-brand-700 hover:underline">
                Search for the exact words instead
              </button>
            </div>
          )}

          {error && products.length === 0 ? (
            <p className="text-slate-500">
              Couldn't reach the server.{" "}
              <button onClick={retry} className="font-medium text-brand-700 hover:underline">Try again</button>
            </p>
          ) : resolving || (loading && products.length === 0) ? (
            <ProductGridSkeleton count={6} />
          ) : products.length === 0 ? (
            <p className="text-slate-500">
              No items found.
              {intent && (
                <>
                  {" "}Try removing a filter above, or{" "}
                  <button onClick={() => navigate(exactUrl)} className="font-medium text-brand-700 hover:underline">search the exact words</button>.
                </>
              )}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((item) => (
                  <div key={item.id} onClick={() => addToRecentlyViewed(item)}>
                    <ProductCard product={item} />
                  </div>
                ))}
              </div>
              <InfiniteScroll hasMore={hasMore} loading={loading} onLoadMore={loadMore} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

