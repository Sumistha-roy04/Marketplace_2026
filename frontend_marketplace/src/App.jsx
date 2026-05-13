// App view
import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Footer from "./components/Footer.jsx";
import Header from "./components/Header.jsx";
import { applyTheme, isDarkModeEnabled } from "./utility/theme.js";
import { AuthProvider } from "./contexts/AuthContext.jsx";
import { userAPI } from "./services/api.js";

// Page imports
import Home from "./Pages/Home/Home.jsx";
import About from "./Pages/About/About.jsx";
import Account from "./Pages/Account/Account.jsx";
import Contact from "./Pages/Contact/Contact.jsx";
import HelpCenter from "./Pages/HelpCenter/HelpCenter.jsx";
import Login from "./Pages/Login/Login.jsx";
import PostAd from "./Pages/PostAd/PostAd.jsx";
import PrivacyPolicy from "./Pages/PrivacyPolicy/PrivacyPolicy.jsx";
import Register from "./Pages/Register/Register.jsx";
import SafetyTips from "./Pages/SafetyTips/SafetyTips.jsx";
import Search from "./Pages/Search/Search.jsx";
import OrderStatus from "./Pages/OrderStatus/OrderStatus.jsx";
import Cookies from "./Pages/Cookies/Cookies.jsx";
import Blog from "./Pages/Blog/Blog.jsx";
import TermsConditions from "./Pages/Terms_and_Conditions/Terms_and_Conditions.jsx";
import CategoryPage from "./Pages/CategoryPage/CategoryPage.jsx";
import ProductDetail from "./Pages/ProductDetail/ProductDetail.jsx";
import BestDeals from "./Pages/BestDeals/BestDeals.jsx";
import Checkout from "./Pages/Checkout/Checkout.jsx";
import MyAds from "./Pages/MyAds/MyAds.jsx";

function App() {
  // Apply saved theme preference on app load
  useEffect(() => {
    applyTheme(isDarkModeEnabled());
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token");
    // No token → user is logged out
    if (!token) return;

    const reLogin = async () => {
      try {
        const role = localStorage.getItem("role") || "User"; // Fallback to User
        const currentToken = localStorage.getItem("token");

        if (!role || !currentToken) {
          throw new Error("Missing auth data");
        }

        // ✅ Centralized endpoint mapping
        const endpointMap = {
          Admin: "admin",
          User: "users",
          Facilitator: "facilitator",
          Community: "communities", // future ready
        };

        const endpointPrefix = endpointMap[role];

        if (!endpointPrefix) {
          throw new Error("Invalid role");
        }

        // Using userAPI to ping backend and verify the token is active
        const res = await userAPI.getProfile();
        
        // Naya data aane par user ko refresh karo
        const user = res.data;

        // ✅ Store updated data inside localStorage (Replaces Redux dispatch)
        localStorage.setItem("user", JSON.stringify(user));
        
      } catch (error) {
        console.log("Re-login failed:", error?.message);

        // Clear localStorage and kick to login if session is dead
        localStorage.clear();
        window.location.href = "/login";
      }
    };

    reLogin();
  }, []);

  // Render component UI
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex flex-col min-h-screen">
          <div className="flex-1 overflow-y-auto">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/account" element={<Account />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/help" element={<HelpCenter />} />
              <Route path="/login" element={<Login />} />
              <Route path="/post-ad" element={<PostAd />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/cookies" element={<Cookies />} />
              <Route path="/register" element={<Register />} />
              <Route path="/safety" element={<SafetyTips />} />
              <Route path="/safety-tips" element={<SafetyTips />} />
              <Route path="/order-status" element={<OrderStatus />} />
              <Route path="/search" element={<Search />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/my-ads" element={<MyAds />} />
              <Route path="/terms" element={<TermsConditions />} />
              <Route
                path="/terms-and-conditions"
                element={<TermsConditions />}
              />
              <Route
                path="/category/:categoryName"
                element={<CategoryPage />}
              />
              <Route
                path="/category/:categoryName/:subCategory"
                element={<CategoryPage />}
              />
              <Route path="/best-deals" element={<BestDeals />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/product/:productId" element={<ProductDetail />} />
            </Routes>
          </div>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
