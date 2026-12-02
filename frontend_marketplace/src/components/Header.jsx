import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, FileText, Package, LogOut, MessageSquare, ShoppingCart, ShieldCheck, Search, LayoutGrid, Plus, Store, Tag } from "lucide-react";
import CategoriesModal from "./CategoriesModal.jsx";
import CartModal from "./CartModal.jsx";
import { useUnreadMessages } from "../hooks/useUnreadMessages.js";
import { useAuth } from "../contexts/useAuth.jsx";
import {
  getCartItems,
  getWishlistItems,
  moveWishlistToCart,
  removeFromCart,
  removeFromWishlist,
  subscribeMarketplaceStore,
  updateCartQty,
} from "../utility/marketplaceStore.js";
import {
  getSelectedCurrency,
  setSelectedCurrency,
  subscribeCurrencyChange,
} from "../utility/currency.js";

// Top-level navigation bar wiring together auth, cart, chat, and search in one place.
function Header({
  activePage = "home",
  searchQuery = "",
  onSearchQueryChange,
  onSearchSubmit = (event) => event.preventDefault(),
  darkMode = false,
  onToggleDarkMode,
  showDarkModeToggle = false,
}) {
  const navigate = useNavigate();
  // Pull authentication context
  const { user, logout } = useAuth();
  const [showCategories, setShowCategories] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);
  const [showCurrencyMenu, setShowCurrencyMenu] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [language, setLanguage] = useState("English");
  const [currency, setCurrency] = useState(() => getSelectedCurrency());
  const unreadMessages = useUnreadMessages(Boolean(user));
  const [cartItems, setCartItems] = useState(() => getCartItems());
  const [wishlistItems, setWishlistItems] = useState(() => getWishlistItems());

  // Setup component side effects
  useEffect(() => {
    const sync = () => {
      setCartItems(getCartItems());
      setWishlistItems(getWishlistItems());
    };
    sync();
    return subscribeMarketplaceStore(sync);
  }, []);

  useEffect(() => subscribeCurrencyChange(setCurrency), []);

  // Setup component side effects
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showAccountMenu && !e.target.closest(".account-menu-container")) {
        setShowAccountMenu(false);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showAccountMenu]);

  const handleLogout = () => {
    logout();
    setShowAccountMenu(false);
    navigate("/");
  };

  const getInitial = () => user?.name?.charAt(0).toUpperCase() || "A";

  const linkClass = (page) =>
    page === activePage
      ? "rounded-lg bg-brand-50 px-3 py-1.5 text-brand-700 font-semibold"
      : "rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition";

  // Render component UI
  return (
    <>
      {/* Top utility bar */}
      <div className="hidden md:flex justify-end px-6 py-2 bg-slate-900 text-[0.78rem] font-medium text-slate-300">
        <div className="flex items-center gap-5">

          {/* Language selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowCurrencyMenu(false);
                setShowLanguageMenu((v) => !v);
              }}
              className="flex items-center gap-1 transition hover:text-white"
            >
              {language} <span className="text-[0.65rem]">▾</span>
            </button>
            {showLanguageMenu && (
              <div className="absolute right-0 top-full z-20 mt-2 w-36 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
                {["English", "Hindi", "Spanish"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setLanguage(item);
                      setShowLanguageMenu(false);
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-[0.85rem] text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Currency selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowLanguageMenu(false);
                setShowCurrencyMenu((v) => !v);
              }}
              className="flex items-center gap-1 transition hover:text-white"
            >
              {currency} <span className="text-[0.65rem]">▾</span>
            </button>
            {showCurrencyMenu && (
              <div className="absolute right-0 top-full z-20 mt-2 w-28 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
                {["INR", "USD", "EUR"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setSelectedCurrency(item);
                      setShowCurrencyMenu(false);
                    }}
                    className="block w-full rounded-xl px-3 py-2 text-left text-[0.85rem] text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Link to="/order-status" className="transition hover:text-white">Order Status</Link>
        </div>
      </div>

      {/* Main header row */}
      <div className="flex flex-wrap items-center justify-between gap-y-4 gap-x-2 border-b border-slate-200 bg-white px-4 md:px-6 py-3.5">
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm shadow-brand-600/30">
              <Store size={19} strokeWidth={2.4} />
            </span>
            <h1 className="text-[1.2rem] sm:text-[1.35rem] md:text-[1.5rem] font-extrabold tracking-[-0.03em] text-slate-900">
              Market<span className="text-brand-600">place</span>
            </h1>
          </Link>

          <button
            type="button"
            onClick={() => setShowCategories(true)}
            className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-[0.88rem] font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            <LayoutGrid size={16} /> Categories
          </button>
        </div>

        <form onSubmit={onSearchSubmit} className="relative w-full order-last mt-1 md:mt-0 md:order-none md:flex-1 md:max-w-2xl md:mx-4">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Search listings"
            placeholder="Search phones, cars, furniture…"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange?.(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-11 pr-4 text-[0.93rem] outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
          />
        </form>

        <div className="flex items-center gap-3 sm:gap-5 text-lg">
          {!user ? (
            <>
              <Link
                to="/login"
                className="hidden sm:inline-block rounded-lg px-3 py-1.5 text-[0.85rem] font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-[0.85rem] font-semibold text-white transition-colors hover:bg-slate-700"
              >
                Sign up
              </Link>
            </>
          ) : (
            <div className="relative account-menu-container">
              <button
                type="button"
                onClick={() => setShowAccountMenu(!showAccountMenu)}
                className="flex items-center justify-center w-10 h-10 rounded-full bg-brand-600 text-white font-bold text-lg transition hover:bg-brand-700"
                title={user.name}
              >
                {getInitial()}
              </button>

              {showAccountMenu && (
                <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="px-4 py-5 border-b bg-gradient-to-r from-brand-50 to-brand-100">
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 w-12 h-12 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold text-lg">
                        {getInitial()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
                        <p className="text-xs text-slate-600 truncate">{user.email}</p>
                      </div>
                    </div>
                  </div>
                  <div className="px-2 py-2">
                    <Link to="/account" onClick={() => setShowAccountMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-600 rounded-lg transition">
                      <User size={18} /><span>My Account</span>
                    </Link>
                    <Link to="/my-ads" onClick={() => setShowAccountMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-600 rounded-lg transition">
                      <FileText size={18} /><span>Seller dashboard</span>
                    </Link>
                    {user.role === "admin" && (
                      <Link to="/admin" onClick={() => setShowAccountMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-600 rounded-lg transition">
                        <ShieldCheck size={18} /><span>Admin panel</span>
                      </Link>
                    )}
                    <Link to="/order-status" onClick={() => setShowAccountMenu(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-600 rounded-lg transition">
                      <Package size={18} /><span>Orders</span>
                    </Link>
                    <div className="my-2 border-t" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition"
                    >
                      <LogOut size={18} /><span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate(user ? "/messages" : "/login")}
            aria-label={unreadMessages ? `Messages, ${unreadMessages} unread` : "Messages"}
            className="relative text-slate-700 hover:text-brand-600 transition"
          >
            <MessageSquare size={22} />
            {unreadMessages > 0 && (
              <span className="absolute -right-2 -top-2 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
                {unreadMessages > 9 ? "9+" : unreadMessages}
              </span>
            )}
          </button>
          <button type="button" onClick={() => setShowCart(true)} aria-label="Open cart" className="text-slate-700 hover:text-brand-600 transition">
            <ShoppingCart size={22} />
          </button>
        </div>
      </div>

      {/* Nav bar */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6 py-2 overflow-x-auto whitespace-nowrap scrollbar-hide">
        <div className="flex gap-1 text-[0.92rem] font-medium min-w-max mr-4">
          <Link to="/" className={linkClass("home")}>Home</Link>
          <Link to="/about" className={linkClass("about")}>About</Link>
          <Link to="/blog" className={linkClass("blog")}>Blog</Link>
          <Link to="/contact" className={linkClass("contact")}>Contact</Link>
        </div>

        <div className="flex items-center gap-3 text-[0.88rem] font-semibold min-w-max">

          {/* Post Ad now navigates directly — no prop needed */}
          <Link
            to="/post-ad"
            className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-white shadow-sm shadow-brand-600/30 transition hover:bg-brand-700"
          >
            <Plus size={16} strokeWidth={2.6} /> Post Ad
          </Link>

          <Link to="/best-deals" className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-4 py-2 text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100">
            <Tag size={15} /> Best Deals
          </Link>

          {showDarkModeToggle && (
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[0.8rem] font-medium text-slate-700 transition hover:border-brand-500 hover:text-brand-600"
            >
              <span>Dark Mode</span>
              <span className={`relative h-4 w-8 rounded-full transition ${darkMode ? "bg-brand-500" : "bg-slate-300"}`}>
                <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${darkMode ? "left-4.5" : "left-0.5"}`} />
              </span>
            </button>
          )}
        </div>
      </div>

      {showCategories && <CategoriesModal onClose={() => setShowCategories(false)} />}
      {showCart && (
        <CartModal
          isOpen={showCart}
          onClose={() => setShowCart(false)}
          cartItems={cartItems}
          wishlistItems={wishlistItems}
          onIncreaseQty={(id) => updateCartQty(id, 1)}
          onDecreaseQty={(id) => updateCartQty(id, -1)}
          onRemoveCartItem={removeFromCart}
          onMoveWishlistToCart={moveWishlistToCart}
          onRemoveWishlistItem={removeFromWishlist}
        />
      )}
    </>
  );
}

export default Header;