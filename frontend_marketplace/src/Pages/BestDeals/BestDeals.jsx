// BestDeals view
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header.jsx";
import { Flame, Search, Star, MapPin, Clock } from "lucide-react";
import { useProductFeed } from "../../hooks/useProductFeed.js";
import { useDebouncedValue } from "../../hooks/useDebouncedValue.js";
import InfiniteScroll from "../../components/InfiniteScroll.jsx";
import ProductGridSkeleton from "../../components/ProductGridSkeleton.jsx";
import {
  formatCurrency,
  getSelectedCurrency,
  subscribeCurrencyChange,
} from "../../utility/currency.js";
import { PRODUCT_CATEGORIES, BEST_DEALS_SORT_OPTIONS } from "../../constants/filters.js";

export default function BestDeals() {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState("All");
  const [sortBy, setSortBy] = useState("default");
  const [searchQuery, setSearchQuery] = useState("");
  const [currency, setCurrency] = useState(() => getSelectedCurrency());
  const debouncedSearch = useDebouncedValue(searchQuery.trim());

  // Deals are featured listings; the server handles category, search, sort and paging
  const filters = useMemo(() => {
    const f = { featured: "true", sort: sortBy === "default" ? "newest" : sortBy };
    if (activeCategory !== "All") f.category = activeCategory;
    if (debouncedSearch) f.search = debouncedSearch;
    return f;
  }, [activeCategory, sortBy, debouncedSearch]);

  const { products: filtered, total, hasMore, loading, loadMore } = useProductFeed(filters);

  useEffect(() => subscribeCurrencyChange(setCurrency), []);

  const topPick = filtered[0];
  const rest = filtered.slice(1);

  // Render component UI
  return (
    <div className="min-h-screen bg-white">
      <Header activePage="best-deals" onSearchQueryChange={setSearchQuery} searchQuery={searchQuery} onSearchSubmit={(e) => e.preventDefault()} onPostAdClick={() => navigate("/post-ad")} />

      <div className="relative overflow-hidden bg-linear-to-br from-brand-600 to-brand-400 px-6 py-14 text-white">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10" />
        <div className="absolute -bottom-10 left-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative mx-auto max-w-4xl text-center">
          <span className="inline-block rounded-full bg-white/20 px-4 py-1 text-[0.78rem] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-1.5 w-fit mx-auto">
            <Flame size={14} className="inline" /> Limited Time
          </span>
          <h1 className="mt-4 text-[2.8rem] font-extrabold tracking-[-0.03em]">Best Deals</h1>
          <p className="mt-3 text-[1.05rem] text-brand-100">
            Hand-picked listings with the biggest savings — updated daily
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <div className="rounded-2xl bg-white/15 px-5 py-3 text-center">
              <p className="text-2xl font-bold">{loading && filtered.length === 0 ? "…" : total}</p>
              <p className="text-[0.75rem] text-brand-100">Active Deals</p>
            </div>
            <div className="rounded-2xl bg-white/15 px-5 py-3 text-center">
              <p className="text-2xl font-bold">{PRODUCT_CATEGORIES.length - 1}</p>
              <p className="text-[0.75rem] text-brand-100">Categories</p>
            </div>
            <div className="rounded-2xl bg-white/15 px-5 py-3 text-center">
              <p className="text-2xl font-bold">Up to 60%</p>
              <p className="text-[0.75rem] text-brand-100">Off</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8">

        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div className="flex flex-wrap gap-2">
            {PRODUCT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-[0.85rem] font-semibold transition ${
                  activeCategory === cat
                    ? "bg-brand-600 text-white shadow"
                    : "bg-slate-100 text-slate-600 hover:bg-brand-50 hover:text-brand-700"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-[0.85rem] font-medium text-slate-700 outline-none focus:border-brand-400"
          >
            {BEST_DEALS_SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {loading && filtered.length === 0 ? (
          <ProductGridSkeleton count={8} />
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center">
            <Search size={48} className="mx-auto text-slate-300" />
            <p className="mt-4 text-lg font-semibold text-slate-700">No deals found</p>
            <p className="mt-1 text-sm text-slate-400">Try a different category or search term</p>
          </div>
        ) : (
          <>
            {topPick && (
              <div
                onClick={() => navigate(`/product/${topPick.id}`)}
                className="mb-8 cursor-pointer overflow-hidden rounded-[28px] border border-brand-100 bg-white shadow-lg transition hover:-translate-y-1 hover:shadow-2xl"
              >
                <div className="grid md:grid-cols-2">
                  <div className="relative h-64 md:h-auto overflow-hidden">
                    <img src={topPick.image || topPick.images?.[0]?.url} alt={topPick.title} className="h-full w-full object-cover" />
                    <span className="absolute left-4 top-4 flex items-center gap-1 rounded-full bg-brand-600 px-3 py-1 text-[0.75rem] font-bold text-white shadow">
                      <Star size={12} className="fill-white" /> Top Pick
                    </span>
                  </div>
                  <div className="flex flex-col justify-center p-8">
                    <span className="text-[0.72rem] font-bold uppercase tracking-[0.2em] text-brand-500">{topPick.category}</span>
                    <h2 className="mt-2 text-[1.6rem] font-bold tracking-[-0.02em] text-slate-900">{topPick.title}</h2>
                    <p className="mt-3 text-[0.9rem] leading-relaxed text-slate-500 line-clamp-3">{topPick.description}</p>
                    <div className="mt-5 flex items-center justify-between">
                      <p className="text-[2rem] font-extrabold tracking-[-0.03em] text-brand-600">{formatCurrency(topPick.price, currency)}</p>
                      <div className="text-right text-[0.8rem] text-slate-400">
                        <p className="flex items-center justify-end gap-1"><MapPin size={12} /> {topPick.location}</p>
                        <p className="mt-1 flex items-center justify-end gap-1"><Clock size={12} /> {topPick.time}</p>
                      </div>
                    </div>
                    <button className="mt-5 rounded-xl bg-brand-600 px-6 py-3 text-[0.88rem] font-semibold text-white transition hover:bg-brand-700">
                      View Deal →
                    </button>
                  </div>
                </div>
              </div>
            )}

            <p className="mb-4 text-[0.85rem] text-slate-400 font-medium">
              Showing <span className="text-brand-600 font-bold">{total}</span> deals
              {activeCategory !== "All" && <> in <span className="text-slate-700 font-semibold">{activeCategory}</span></>}
            </p>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {rest.map((product, index) => (
                <div
                  key={product.id ?? index}
                  onClick={() => navigate(`/product/${product.id}`)}
                  className="group cursor-pointer overflow-hidden rounded-3xl bg-white border border-slate-100 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                >
                  <div className="relative h-48 overflow-hidden">
                    <img
                      src={product.image || product.images?.[0]?.url}
                      alt={product.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-brand-600/90 px-2.5 py-0.5 text-[0.7rem] font-bold text-white">
                      DEAL
                    </span>
                  </div>
                  <div className="p-4">
                    <p className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-brand-500">{product.category}</p>
                    <p className="mt-2 text-[1.3rem] font-extrabold tracking-[-0.02em] text-brand-600">{formatCurrency(product.price, currency)}</p>
                    <p className="mt-1 flex items-center gap-1 text-[0.78rem] text-slate-400"><MapPin size={12} /> {product.location}</p>
                  </div>
                </div>
              ))}
            </div>
            <InfiniteScroll hasMore={hasMore} loading={loading} onLoadMore={loadMore} />
          </>
        )}
      </div>
    </div>
  );
}

