// App view
import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Footer from "./components/Footer.jsx";
import Header from "./components/Header.jsx";
import { applyTheme, isDarkModeEnabled } from "./utility/theme.js";
import { AuthProvider } from "./contexts/AuthContext.jsx";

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
    const refreshToken = localStorage.getItem("RefreshToken");
    // No refresh token → user is logged out
    if (!refreshToken) {
      dispatch(stopAuthLoading());
      return;
    }
    const reLogin = async () => {
      try {
        const role = localStorage.getItem("role");
        const refreshToken = localStorage.getItem("RefreshToken");

        if (!role || !refreshToken) {
          throw new Error("Missing auth data");
        }

        // ✅ Centralized endpoint mapping
        const endpointMap = {
          Admin: "admin/auth/refresh-tokens",
          User: "users/auth/refresh-tokens",
          Facilitator: "facilitator/auth/refresh-token",
          Community: "communities/community/auth/refresh-token", // future ready
        };

        const endpoint = endpointMap[role];

        if (!endpoint) {
          throw new Error("Invalid role");
        }

        const res = await FetchData(endpoint, "post", { refreshToken });

        const { user, tokens } = res.data.data;

        // ✅ Store tokens
        localStorage.setItem("AccessToken", tokens.AccessToken);
        localStorage.setItem("RefreshToken", tokens.RefreshToken);

        // ✅ Update redux
        dispatch(addUser(user));
      } catch (error) {
        console.log("Re-login failed:", error?.message);

        localStorage.clear();
        dispatch(clearUser());
      } finally {
        dispatch(stopAuthLoading());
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
