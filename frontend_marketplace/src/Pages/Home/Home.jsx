// Home view
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import ProductCard from "../../components/ProductCard.jsx";
import Header from "../../components/Header.jsx";
import CategoriesBar from "../../components/CategoriesBar.jsx";
import { productsData } from "../../constants/products.js";
import { useProductFeed } from "../../hooks/useProductFeed.js";
import InfiniteScroll from "../../components/InfiniteScroll.jsx";
import ProductGridSkeleton from "../../components/ProductGridSkeleton.jsx";
import { isDarkModeEnabled, setDarkMode } from "../../utility/theme.js";

const HERO_IMAGES = [
  "https://images.unsplash.com/photo-1607083206968-13611e3d76db",
  "https://images.unsplash.com/photo-1515168833906-d2a3b82b302a",
  "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da",
];

function Home() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Ads");

  // The server filters by category and returns 12 listings at a time
  const filters = useMemo(
    () => (selectedCategory === "All Ads" ? {} : { category: selectedCategory }),
    [selectedCategory]
  );
  const { products, total, hasMore, loading, error, loadMore } = useProductFeed(filters);

  const [currentSlide, setCurrentSlide] = useState(0);
  const [darkMode, setDarkModeState] = useState(() => isDarkModeEnabled());

  // Setup component side effects
  useEffect(() => {
    // Rotate hero visuals on a fixed interval for lightweight motion.
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % HERO_IMAGES.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Setup component side effects
  useEffect(() => {
    // Keep local UI state aligned with global theme changes.
    const onThemeChange = (event) => {
      setDarkModeState(Boolean(event.detail?.darkMode));
    };

    window.addEventListener("themechange", onThemeChange);
    return () => window.removeEventListener("themechange", onThemeChange);
  }, []);

  // If the API is unreachable, show the bundled sample listings instead of an empty page
  const usingFallback = Boolean(error) && products.length === 0;
  const visibleProducts = useMemo(() => {
    if (!usingFallback) return products;
    if (selectedCategory === "All Ads") return productsData;
    return productsData.filter(
      (item) => item.category?.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [products, usingFallback, selectedCategory]);

  // Process form submission
  const handleSearchSubmit = (event) => {
    // Normalize empty searches to the base search route.
    event.preventDefault();

    const trimmedQuery = searchQuery.trim();
    navigate(trimmedQuery ? `/search?q=${encodeURIComponent(trimmedQuery)}` : "/search");
  };

  // Render component UI
  return (
    <div className="bg-slate-50 min-h-screen flex flex-col">
      <Header
        activePage="home"
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        showDarkModeToggle
      />

      <section className="relative overflow-hidden bg-slate-950">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-violet-500/25 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 md:grid-cols-2 md:py-20">
          <div className="text-white">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-brand-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Thousands of local listings
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-[-0.03em] md:text-5xl">
              Buy &amp; sell anything,{" "}
              <span className="bg-gradient-to-r from-brand-300 to-violet-300 bg-clip-text text-transparent">right near you.</span>
            </h1>
            <p className="mt-4 max-w-md text-base text-slate-300">
              Chat with sellers, pay securely and track every order in one place.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => document.getElementById("listings")?.scrollIntoView({ behavior: "smooth" })}
                className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-brand-50"
              >
                Start browsing
              </button>
              <button
                type="button"
                onClick={() => navigate("/post-ad")}
                className="rounded-lg border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Sell an item
              </button>
            </div>
          </div>
          <div className="relative hidden h-80 md:block">
            {HERO_IMAGES.map((src, i) => (
              <div
                key={src}
                className={`absolute inset-0 rounded-3xl bg-slate-800 bg-cover bg-center shadow-2xl ring-1 ring-white/10 transition-opacity duration-700 ${i === currentSlide ? "opacity-100" : "opacity-0"}`}
                style={{ backgroundImage: `url(${src}?w=900&q=70&auto=format)` }}
              />
            ))}
            <div className="absolute -bottom-5 -left-5 rounded-2xl bg-white px-4 py-3 shadow-xl">
              <p className="text-xs text-slate-500">Buyer protection</p>
              <p className="text-sm font-semibold text-slate-900">Verified sellers &amp; secure checkout</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-6">
        <CategoriesBar
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
        />
      </div>

      <div id="listings" className="max-w-6xl mx-auto w-full scroll-mt-4 p-6">
        {!usingFallback && !loading && total > 0 && (
          <p className="mb-4 text-sm font-medium text-slate-500">{total} listings</p>
        )}

        {loading && products.length === 0 ? (
          <ProductGridSkeleton />
        ) : visibleProducts.length === 0 ? (
          <p className="py-16 text-center text-slate-500">No products available</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {visibleProducts.map((item, index) => (
              <ProductCard key={item.id ?? index} product={item} />
            ))}
          </div>
        )}

        {!usingFallback && products.length > 0 && (
          <InfiniteScroll hasMore={hasMore} loading={loading} onLoadMore={loadMore} />
        )}
      </div>
    </div>
  );
}

export default Home;
