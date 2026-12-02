// Search view
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useProductFeed } from "../../hooks/useProductFeed.js";
import InfiniteScroll from "../../components/InfiniteScroll.jsx";
import ProductGridSkeleton from "../../components/ProductGridSkeleton.jsx";
import ProductCard from "../../components/ProductCard.jsx";
import Header from "../../components/Header.jsx";
import SavedSearchesWidget from "../../components/SavedSearchesWidget.jsx";
import { addSavedSearch, addToRecentlyViewed } from "../../utility/userTracking.js";


export default function Search() {

  const location = useLocation();
  const navigate = useNavigate();
  const queryFromUrl = new URLSearchParams(location.search).get("q") || "";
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

  // Search runs on the server against the submitted query, not on every keystroke
  const filters = useMemo(() => (queryFromUrl.trim() ? { search: queryFromUrl.trim() } : {}), [queryFromUrl]);
  const { products, total, hasMore, loading, error, loadMore, retry } = useProductFeed(filters);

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
          <p className="mb-8 text-sm text-slate-500">
            {loading && products.length === 0 ? "Searching…" : `${total} ${total === 1 ? "result" : "results"}`}
          </p>

          {error && products.length === 0 ? (
            <p className="text-slate-500">
              Couldn't reach the server.{" "}
              <button onClick={retry} className="font-medium text-brand-700 hover:underline">Try again</button>
            </p>
          ) : loading && products.length === 0 ? (
            <ProductGridSkeleton count={6} />
          ) : products.length === 0 ? (
            <p className="text-slate-500">No items found.</p>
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

