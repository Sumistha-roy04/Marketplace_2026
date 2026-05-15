// Home view
import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import ProductCard from "../../components/ProductCard.jsx";
import Header from "../../components/Header.jsx";
import CategoriesBar from "../../components/CategoriesBar.jsx";
import { productsData } from "../../constants/products.js";
import { productAPI } from "../../services/api.js";
import { isDarkModeEnabled, setDarkMode } from "../../utility/theme.js";

const HERO_IMAGES = [
  "https://images.unsplash.com/photo-1607083206968-13611e3d76db",
  "https://images.unsplash.com/photo-1515168833906-d2a3b82b302a",
  "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da",
];

function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const [products, setProducts] = useState(productsData);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Ads");

  const [currentSlide, setCurrentSlide] = useState(0);
  const [darkMode, setDarkModeState] = useState(() => isDarkModeEnabled());

  // Fetch products on mount and whenever we return to home page
  useEffect(() => {
    let isMounted = true;

    const loadProducts = async () => {
      try {
        const response = await productAPI.getAllProducts();
        if (!isMounted) return;

        if (response.data.products && response.data.products.length > 0) {
          setProducts(response.data.products);
        } else {
          setProducts(productsData);
        }
      } catch (err) {
        if (!isMounted) return;
        console.warn("Failed to fetch from backend, using mock data:", err.message);
        setProducts(productsData);
      }
    };

    loadProducts();

    return () => {
      isMounted = false;
    };
  }, [location.pathname]);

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

  const visibleProducts = useMemo(() => {
    if (selectedCategory === "All Ads") {
      return products;
    }

    return products.filter(
      (item) => item.category?.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [products, selectedCategory]);

  // Process form submission
  const handleSearchSubmit = (event) => {
    // Normalize empty searches to the base search route.
    event.preventDefault();

    const trimmedQuery = searchQuery.trim();
    navigate(trimmedQuery ? `/search?q=${encodeURIComponent(trimmedQuery)}` : "/search");
  };

  // Render component UI
  return (
    <div className="bg-gray-50 min-h-screen flex flex-col">
      <Header
        activePage="home"
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        showDarkModeToggle
      />

      <div className="p-4 md:p-10 bg-gray-100 text-center">
        <div
          className="h-64 md:h-96 rounded-xl bg-cover bg-center relative"
          style={{ backgroundImage: `url(${HERO_IMAGES[currentSlide]})` }}
        >
          <div className="absolute inset-0 bg-black/40 flex flex-col justify-center items-center text-white">
            <h1 className="text-3xl font-bold">Buy & Sell Anything</h1>
            <p className="mt-2">Find great deals near you</p>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-6">
        <CategoriesBar
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
        />
      </div>

      <div className="max-w-6xl mx-auto p-6">
        {visibleProducts.length === 0 && <p>No products available</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {visibleProducts.map((item, index) => (
            <ProductCard
              key={item.id ?? index}
              product={item}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default Home;
