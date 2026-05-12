import { Star } from "lucide-react";
// MyAds view
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header.jsx";
import { productAPI } from "../../services/api.js";
import { userAPI } from "../../services/api.js";
import {
  formatCurrency,
  getSelectedCurrency,
  subscribeCurrencyChange,
} from "../../utility/currency.js";
import { isDarkModeEnabled } from "../../utility/theme.js";

export default function MyAds() {
  const navigate = useNavigate();
  const [myAds, setMyAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currency, setCurrency] = useState(() => getSelectedCurrency());
  const [darkMode, setDarkMode] = useState(() => isDarkModeEnabled());

  // Process form submission
  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmedQuery = searchQuery.trim();
    navigate(trimmedQuery ? `/search?q=${encodeURIComponent(trimmedQuery)}` : "/search");
  };

  // Fetch user and their products
  useEffect(() => {
    const fetchUserAndProducts = async () => {
      try {
        setLoading(true);
        const userResponse = await userAPI.getProfile();
        if (userResponse.data.user) {
          const userData = userResponse.data.user;

          // Fetch user's products
          if (userData.id || userData._id) {
            const sellerId = userData.id || userData._id;
            const productsResponse = await productAPI.getProductsBySeller(sellerId);
            if (productsResponse.data.products && Array.isArray(productsResponse.data.products)) {
              setMyAds(productsResponse.data.products);
            }
          }
        }
      } catch (error) {
        console.error("Failed to fetch ads:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserAndProducts();
  }, []);

  // Listen for theme changes
  useEffect(() => {
    const onThemeChange = (event) => {
      setDarkMode(Boolean(event.detail?.darkMode));
    };
    window.addEventListener("themechange", onThemeChange);
    return () => window.removeEventListener("themechange", onThemeChange);
  }, []);

  useEffect(() => subscribeCurrencyChange(setCurrency), []);

  const deleteAd = async (id) => {
    if (!confirm("Are you sure you want to delete this ad?")) return;

    try {
      await productAPI.deleteProduct(id);
      setMyAds(myAds.filter((ad) => ad.id !== id));
    } catch (error) {
      console.error("Failed to delete ad:", error);
      alert("Failed to delete ad. Please try again.");
    }
  };

  // Render component UI
  return (
    <div className={`${darkMode ? "bg-slate-950 text-slate-100" : "bg-gray-50"}`}>
      <Header
        activePage="my-ads"
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        onPostAdClick={() => navigate("/post-ad")}
      />

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className={`text-3xl font-bold ${darkMode ? "text-white" : "text-gray-900"}`}>
              My Ads
            </h1>
            <p className={`text-sm mt-1 ${darkMode ? "text-slate-400" : "text-gray-500"}`}>
              Manage your posted listings
            </p>
          </div>
          <button
            onClick={() => navigate("/post-ad")}
            className="bg-teal-600 text-white px-6 py-3 rounded-lg hover:bg-teal-700 transition font-semibold"
          >
            + Post New Ad
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-teal-600"></div>
          </div>
        ) : myAds.length === 0 ? (
          <div className={`flex flex-col items-center justify-center py-20 rounded-xl ${
            darkMode ? "bg-slate-900" : "bg-white"
          } border ${darkMode ? "border-slate-700" : "border-gray-200"}`}>
            <span className="text-5xl mb-4">📋</span>
            <p className="font-semibold text-lg">No ads posted yet</p>
            <p className={`text-sm mt-1 ${darkMode ? "text-slate-400" : "text-gray-500"}`}>
              Start by clicking "Post New Ad"
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {myAds.map((ad) => (
              <div
                key={ad.id}
                className={`rounded-xl overflow-hidden hover:shadow-lg transition cursor-pointer border ${
                  darkMode
                    ? "bg-slate-900 border-slate-700 hover:border-teal-600"
                    : "bg-white border-gray-200 hover:border-teal-600"
                }`}
              >
                <div className="relative bg-gray-300 h-48 overflow-hidden">
                  <img
                    src={ad.image || ad.images?.[0]?.url || ad.photos?.[0] || "https://via.placeholder.com/400x300?text=No+Image"}
                    alt={ad.title}
                    className="w-full h-full object-cover hover:scale-105 transition duration-300"
                  />
                  <div className={`absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-semibold ${
                    ad.featured
                      ? "bg-yellow-100 text-yellow-800"
                      : "bg-gray-100 text-gray-800"
                  }`}>
                    {ad.featured ? "â­ Featured" : "Active"}
                  </div>
                </div>

                <div className="p-4">
                  <p className={`font-semibold line-clamp-2 ${darkMode ? "text-white" : "text-gray-900"}`}>
                    {ad.title}
                  </p>
                  <p className="text-teal-600 font-bold text-lg mt-2">
                    {formatCurrency(ad.price, currency)}
                  </p>

                  <div className={`flex gap-2 mt-2 text-xs ${darkMode ? "text-slate-400" : "text-gray-500"}`}>
                    <span>{ad.category}</span>
                    <span>•</span>
                    <span>{ad.time || "Just now"}</span>
                  </div>

                  {ad.condition && (
                    <p className={`text-sm mt-2 ${darkMode ? "text-slate-300" : "text-gray-600"}`}>
                      Condition: <span className="font-medium">{ad.condition}</span>
                    </p>
                  )}

                  <div className="flex gap-2 mt-4">
                    <button
                      onClick={() => navigate(`/product/${ad.id}`)}
                      className="flex-1 bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400 px-3 py-2 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50 transition font-medium text-sm"
                    >
                      View
                    </button>
                    <button
                      onClick={() => deleteAd(ad.id)}
                      className="flex-1 bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400 px-3 py-2 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/50 transition font-medium text-sm"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

