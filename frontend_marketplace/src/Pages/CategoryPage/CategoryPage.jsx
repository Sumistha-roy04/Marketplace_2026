import { Search } from "lucide-react";
// CategoryPage view
import { useState, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ProductCard from "../../components/ProductCard";
import Header from "../../components/Header";
import InfiniteScroll from "../../components/InfiniteScroll.jsx";
import ProductGridSkeleton from "../../components/ProductGridSkeleton.jsx";
import { useProductFeed } from "../../hooks/useProductFeed.js";
import { useDebouncedValue } from "../../hooks/useDebouncedValue.js";
import { CATEGORY_PAGE_SORT_OPTIONS, CONDITION_OPTIONS } from "../../constants/filters.js";

function CategoryPage() {
  const { categoryName, subCategory } = useParams();
  const navigate = useNavigate();

  const [sortBy, setSortBy] = useState("newest");
  const [maxPrice, setMaxPrice] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [condition, setCondition] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const decodedCategory = decodeURIComponent(categoryName || "");
  const decodedSubCategory = subCategory ? decodeURIComponent(subCategory) : null;

  const debouncedMin = useDebouncedValue(minPrice);
  const debouncedMax = useDebouncedValue(maxPrice);

  // Filtering, sorting and paging all happen on the server
  const filters = useMemo(() => {
    const f = { sort: sortBy };
    if (decodedCategory.toLowerCase() !== "all ads") f.category = decodedCategory;
    if (debouncedMin !== "") f.minPrice = debouncedMin;
    if (debouncedMax !== "") f.maxPrice = debouncedMax;
    if (condition) f.condition = condition;
    return f;
  }, [decodedCategory, sortBy, debouncedMin, debouncedMax, condition]);

  const { products, total, hasMore, loading, error, loadMore, retry } = useProductFeed(filters);

  const clearFilters = () => {
    setSortBy("newest");
    setMinPrice("");
    setMaxPrice("");
    setCondition("");
  };

  // Process form submission
  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmedQuery = searchQuery.trim();
    navigate(trimmedQuery ? `/search?q=${encodeURIComponent(trimmedQuery)}` : "/search");
  };

  // Render component UI
  return (
    <div className="min-h-screen bg-slate-50">
      <Header
        activePage="home"
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        onPostAdClick={() => navigate("/post-ad")}
      />

      <div className="max-w-7xl mx-auto px-4 py-8">

        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-slate-900 capitalize">
            {decodedCategory} Ads
          </h1>
          {decodedSubCategory && (
            <p className="text-sm text-slate-500 mt-1">
              {decodedCategory} &rsaquo; {decodedSubCategory}
            </p>
          )}
          <p className="text-sm text-slate-400 mt-1">{loading && products.length === 0 ? "Loading…" : `${total} ads found`}</p>
        </div>

        <div className="flex flex-col md:flex-row gap-6">

          <aside className="w-full md:w-56 flex-shrink-0">
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">

              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                <span className="text-xs font-medium tracking-wide text-slate-700 uppercase">
                  Filters
                </span>
                <button
                  onClick={clearFilters}
                  className="text-xs text-brand-700 bg-brand-50 rounded-full px-3 py-1 font-medium hover:bg-brand-100 transition"
                >
                  Clear
                </button>
              </div>

              <div className="p-4 space-y-4">

                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">Sort by</p>
                  <div className="space-y-2">
                    {CATEGORY_PAGE_SORT_OPTIONS.map((o) => (
                      <label
                        key={o.value}
                        className="flex items-center gap-2 cursor-pointer text-sm text-slate-700"
                      >
                        <input
                          type="radio"
                          name="sort"
                          value={o.value}
                          checked={sortBy === o.value}
                          onChange={() => setSortBy(o.value)}
                          className="accent-brand-600"
                        />
                        {o.label}
                      </label>
                    ))}
                  </div>
                </div>

                <hr className="border-slate-100" />

                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">Price range (₹)</p>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      placeholder="Min"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value)}
                      className="w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                    <span className="text-slate-300 text-xs">—</span>
                    <input
                      type="number"
                      placeholder="Max"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value)}
                      className="w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                </div>

                <hr className="border-slate-100" />

                <div>
                  <p className="text-xs font-medium text-slate-500 mb-2">Condition</p>
                  <div className="flex flex-wrap gap-2">
                    {CONDITION_OPTIONS.map((c) => (
                      <button
                        key={c}
                        onClick={() => setCondition(condition === c ? "" : c)}
                        className={`text-xs px-3 py-1 rounded-full border font-medium transition ${
                          condition === c
                            ? "border-brand-600 bg-brand-50 text-brand-700"
                            : "border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>

              </div>

            </div>
          </aside>

          <div className="flex-1">
            {error && products.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-slate-500">
                <p className="text-lg font-medium">Couldn't load ads</p>
                <button onClick={retry} className="mt-3 text-sm font-medium text-brand-700 hover:underline">
                  Try again
                </button>
              </div>
            ) : loading && products.length === 0 ? (
              <ProductGridSkeleton count={8} />
            ) : products.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-slate-400">
                <Search size={48} className="mx-auto text-slate-300 mb-4" />
                <p className="text-lg font-medium">No ads found</p>
                <p className="text-sm mt-1">Try adjusting your filters</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {products.map((ad) => (
                    <ProductCard key={ad.id} product={ad} />
                  ))}
                </div>
                <InfiniteScroll hasMore={hasMore} loading={loading} onLoadMore={loadMore} />
              </>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

export default CategoryPage;

