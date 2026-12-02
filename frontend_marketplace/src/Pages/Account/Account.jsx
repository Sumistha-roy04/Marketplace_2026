import { clearLocalSavedItems } from "../../utility/accountSync.js";
import { Flame, Search, Star, MapPin, Clock, Package, FileText, History } from "lucide-react";
// Account view
import { useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import Header from "../../components/Header.jsx";
import {
  getWishlistItems,
  removeFromWishlist,
  subscribeMarketplaceStore,
  getAddresses,
  addAddress,
  updateAddress,
  removeAddress,
} from "../../utility/marketplaceStore.js";
import { isDarkModeEnabled, setDarkMode as setGlobalDarkMode } from "../../utility/theme.js";
import {
  formatCurrency,
  getSelectedCurrency,
  subscribeCurrencyChange,
} from "../../utility/currency.js";
import { DUMMY_USER, DUMMY_MESSAGES, DUMMY_TRANSACTIONS, ACCOUNT_NAV_ITEMS } from "../../constants/account.js";
import { userAPI, productAPI, orderAPI } from "../../services/api.js";

export default function Account() {
  const navigate = useNavigate();

  const storedUser = JSON.parse(localStorage.getItem("user"));
  const [user, setUser] = useState(storedUser || DUMMY_USER);
  const [activeTab, setActiveTab] = useState("Profile");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || DUMMY_USER.name);
  const [phone, setPhone] = useState(user?.phone || DUMMY_USER.phone);
  const [location, setLocation] = useState(user?.location || DUMMY_USER.location);
  const [notifications, setNotifications] = useState(true);
  const [darkMode, setDarkMode] = useState(() => isDarkModeEnabled());
  const [currency, setCurrency] = useState(() => getSelectedCurrency());

  const [myAds, setMyAds] = useState(() =>
    JSON.parse(localStorage.getItem("myAds") || "[]")
  );

  const [orders, setOrders] = useState([]);

  const [wishlist, setWishlist] = useState(getWishlistItems());
  const [addresses, setAddresses] = useState(() => getAddresses());

  const [addrEditingId, setAddrEditingId] = useState(null);
  const [addrForm, setAddrForm] = useState({
    name: "",
    phone: "",
    street: "",
    city: "",
    state: "",
    zipCode: "",
    country: "India",
  });

  // Fetch user details and their products from backend on component mount
  useEffect(() => {
    const fetchUserDetailsAndProducts = async () => {
      try {
        const userResponse = await userAPI.getProfile();
        if (userResponse.data.user) {
          const userData = userResponse.data.user;
          setUser(userData);
          setName(userData.name || DUMMY_USER.name);
          setPhone(userData.phone || DUMMY_USER.phone);
          setLocation(userData.location || DUMMY_USER.location);
          localStorage.setItem("user", JSON.stringify(userData));

          // Fetch user's products from backend
          if (userData.id || userData._id) {
            try {
              const sellerId = userData.id || userData._id;
              const productsResponse = await productAPI.getProductsBySeller(sellerId);
              if (productsResponse.data.products && Array.isArray(productsResponse.data.products)) {
                setMyAds(productsResponse.data.products);
              }
            } catch (productErr) {
              console.error("Failed to fetch user products:", productErr);
              // Keep existing myAds if API fails
            }
          }
        }
      } catch (error) {
        console.error("Failed to fetch user details:", error);
        // Keep existing user data if API fails
      }
    };

    fetchUserDetailsAndProducts();
  }, []);

  // If navigated with ?tab=Addresses open that tab
  const routerLocation = useLocation();
  // Setup component side effects
  useEffect(() => {
    try {
      const params = new URLSearchParams(routerLocation.search);
      const tab = params.get("tab");
      const editId = params.get("edit");
      if (tab) {
        queueMicrotask(() => setActiveTab(tab));
      }
      if (editId) {
        const addr = getAddresses().find((a) => String(a.id) === String(editId));
        if (addr) {
          queueMicrotask(() => {
            setActiveTab("Addresses");
            setAddrEditingId(addr.id);
            setAddrForm({ name: addr.name, phone: addr.phone, street: addr.street, city: addr.city, state: addr.state, zipCode: addr.zipCode, country: addr.country || "India" });
          });
        }
      }
    } catch {
      // ignore
    }
  }, [routerLocation.search]);

  // Keep wishlist in sync when items are added/removed from the shared marketplace store.
  useEffect(() => {
    const unsub = subscribeMarketplaceStore(() => {
      setWishlist(getWishlistItems());
      setAddresses(getAddresses());
    });
    return unsub;
  }, []);

  // Respond to global theme changes so the account page stays consistent with app-wide dark mode toggle.
  useEffect(() => {
    const onThemeChange = (event) => {
      setDarkMode(Boolean(event.detail?.darkMode));
    };

    window.addEventListener("themechange", onThemeChange);
    return () => window.removeEventListener("themechange", onThemeChange);
  }, []);

  useEffect(() => subscribeCurrencyChange(setCurrency), []);

  // Setup component side effects
  useEffect(() => {
    const loadOrders = async () => {
      if (activeTab !== "Orders") return;
      try {
        const res = await orderAPI.getUserOrders();
        if (res.data && Array.isArray(res.data.orders)) {
          setOrders(res.data.orders);
        }
      } catch (err) {
        console.error("Failed to load orders:", err);
      }
    };

    loadOrders();
  }, [activeTab]);

  const logout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    clearLocalSavedItems();
    navigate("/");
  };

  const saveProfile = () => {
    const updated = { ...user, name, phone, location };
    setUser(updated);
    localStorage.setItem("user", JSON.stringify(updated));
    setEditing(false);
  };

  const openNewAddressForm = () => {
    setAddrEditingId(null);
    setAddrForm({ name: "", phone: "", street: "", city: "", state: "", zipCode: "", country: "India" });
  };

  const startEditAddress = (addr) => {
    setAddrEditingId(addr.id);
    setAddrForm({ name: addr.name, phone: addr.phone, street: addr.street, city: addr.city, state: addr.state, zipCode: addr.zipCode, country: addr.country || "India" });
  };

  const submitAddress = () => {
    // basic validation
    if (!addrForm.street || !addrForm.name) return alert("Please enter name and street");
    if (addrForm.zipCode && !/^\d{4,6}$/.test(addrForm.zipCode)) return alert("Please enter a valid zip/postal code");

    if (addrEditingId) {
      updateAddress(addrEditingId, addrForm);
    } else {
      const id = `${addrForm.name.replace(/\s+/g, "-").toLowerCase()}-${Date.now()}`;
      addAddress({ id, ...addrForm });
    }
    setAddrForm({ name: "", phone: "", street: "", city: "", state: "", zipCode: "", country: "India" });
    setAddrEditingId(null);
    setAddresses(getAddresses());
  };

  const handleRemoveAddress = (id) => {
    if (!confirm("Remove this address?")) return;
    removeAddress(id);
    setAddresses(getAddresses());
  };

  const deleteAd = async (id) => {
    if (!confirm("Are you sure you want to delete this ad?")) return;
    
    try {
      // Delete from backend
      await productAPI.deleteProduct(id);
      // Remove from UI
      const updated = myAds.filter((a) => a.id !== id);
      setMyAds(updated);
    } catch (error) {
      console.error("Failed to delete ad:", error);
      alert("Failed to delete ad. Please try again.");
    }
  };

  // Render component UI
  return (
    <div className={`${darkMode ? "min-h-screen bg-slate-950 text-slate-100" : "min-h-screen bg-slate-100"}`}>
      <Header activePage="account" />

      <div className="flex">

        <div className="w-64 min-h-screen bg-white shadow-md p-6 flex flex-col">

          <div className="flex flex-col items-center mb-8">
            <div className="w-20 h-20 rounded-full bg-brand-600 text-white flex items-center justify-center text-3xl font-bold mb-3">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <h2 className="font-semibold text-lg text-center">{user?.name}</h2>
            <p className="text-xs text-slate-400 text-center">{user?.email}</p>
          </div>

          <div className="flex flex-col gap-1 text-sm flex-1">
            {ACCOUNT_NAV_ITEMS.map((item) => (
              <button
                key={item}
                onClick={() => setActiveTab(item)}
                className={`text-left px-3 py-2 rounded-lg transition font-medium flex items-center justify-between ${
                  activeTab === item
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-brand-600"
                }`}
              >
                {item}
                {item === "Favorites" && wishlist.length > 0 && (
                  <span className="text-xs bg-brand-600 text-white rounded-full w-5 h-5 flex items-center justify-center">
                    {wishlist.length}
                  </span>
                )}
                {item === "My Ads" && myAds.length > 0 && (
                  <span className="text-xs bg-brand-600 text-white rounded-full w-5 h-5 flex items-center justify-center">
                    {myAds.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          <button
            onClick={logout}
            className="text-left text-sm text-red-500 hover:underline px-3 py-2 mt-4"
          >
            Logout
          </button>

        </div>

        <div className="flex-1 p-8">

          {activeTab === "Profile" && (
            <div className="bg-white p-6 rounded-xl shadow">
              <div className="flex justify-between mb-6">
                <h3 className="font-semibold text-lg">Personal Information</h3>
                {editing ? (
                  <button onClick={saveProfile} className="text-brand-600 text-sm font-medium">Save</button>
                ) : (
                  <button onClick={() => setEditing(true)} className="text-brand-600 text-sm font-medium">Edit Profile</button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-6 text-sm">
                <div>
                  <p className="text-slate-400 mb-1">Full Name</p>
                  {editing ? (
                    <input value={name} onChange={(e) => setName(e.target.value)} className="border px-2 py-1 rounded w-full" />
                  ) : (
                    <p className="font-medium text-slate-800">{user?.name}</p>
                  )}
                </div>
                <div>
                  <p className="text-slate-400 mb-1">Email</p>
                  <p className="font-medium text-slate-800">{user?.email}</p>
                </div>
                <div>
                  <p className="text-slate-400 mb-1">Phone</p>
                  {editing ? (
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} className="border px-2 py-1 rounded w-full" />
                  ) : (
                    <p className="font-medium text-slate-800">{user?.phone}</p>
                  )}
                </div>
                <div>
                  <p className="text-slate-400 mb-1">Location</p>
                  {editing ? (
                    <input value={location} onChange={(e) => setLocation(e.target.value)} className="border px-2 py-1 rounded w-full" />
                  ) : (
                    <p className="font-medium text-slate-800">{user?.location || "Add location"}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "My Ads" && (
            <div className="bg-white p-6 rounded-xl shadow">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-semibold text-lg">My Ads</h3>
                <button
                  onClick={() => navigate("/post-ad")}
                  className="text-sm bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 transition"
                >
                  + Post New Ad
                </button>
              </div>

              {myAds.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <span className="text-5xl mb-4">📋</span>
                  <p className="font-medium">No ads posted yet</p>
                  <p className="text-sm mt-1">Click "Post New Ad" to get started</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {myAds.map((ad) => (
                    <div key={ad.id} className="border border-slate-100 rounded-xl overflow-hidden hover:shadow-lg transition cursor-pointer"
                         onClick={() => navigate(`/product/${ad.id}`)}>
                      <div className="relative bg-slate-200 h-40 overflow-hidden">
                        <img 
                          src={ad.image || ad.images?.[0]?.url || ad.photos?.[0] || 'https://via.placeholder.com/400x300?text=No+Image'} 
                          alt={ad.title} 
                          className="w-full h-full object-cover" 
                        />
                      </div>
                      <div className="p-4">
                        <p className="font-semibold text-slate-800 line-clamp-2">{ad.title}</p>
                        <p className="text-brand-600 font-bold text-lg mt-2">{formatCurrency(ad.price, currency)}</p>
                        <p className="text-xs text-slate-500 mt-1">{ad.category}</p>
                        <p className="text-xs text-slate-400 mt-1">{ad.time || 'Just now'}</p>
                        <div className="flex gap-2 mt-4">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/product/${ad.id}`);
                            }}
                            className="flex-1 text-sm bg-brand-50 text-brand-600 px-3 py-2 rounded-lg hover:bg-brand-100 transition font-medium"
                          >
                            View
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteAd(ad.id);
                            }}
                            className="flex-1 text-sm bg-red-50 text-red-600 px-3 py-2 rounded-lg hover:bg-red-100 transition font-medium"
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
          )}

          {activeTab === "Messages" && (
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="font-semibold text-lg mb-6">Messages</h3>
              <div className="flex flex-col gap-3">
                {DUMMY_MESSAGES.map((msg) => (
                  <div key={msg.id} className="flex items-center gap-4 p-4 border border-slate-100 rounded-xl hover:bg-slate-50 cursor-pointer transition">
                    <div className="w-10 h-10 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-semibold text-sm shrink-0">
                      {msg.avatar}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-800 text-sm">{msg.from}</p>
                      <p className="text-slate-400 text-xs truncate">{msg.message}</p>
                    </div>
                    <span className="text-xs text-slate-300 shrink-0">{msg.time}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "Favorites" && (
            <div className="bg-white p-6 rounded-xl shadow">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-semibold text-lg">Favorites</h3>
                <span className="text-sm text-slate-400">{wishlist.length} saved</span>
              </div>

              {wishlist.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <span className="text-5xl mb-4">🤍</span>
                  <p className="font-medium">No favorites yet</p>
                  <p className="text-sm mt-1">Add items to your wishlist from any product</p>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {wishlist.map((item) => (
                    <div key={item.id} className="flex items-center gap-4 border border-slate-100 rounded-xl p-4">
                      <img src={item.image || item.images?.[0]?.url} alt={item.title} className="w-20 h-14 rounded-lg object-cover shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-800 truncate">{item.title}</p>
                        <p className="text-xs text-slate-400 mt-1">{item.location}</p>
                      </div>
                      <p className="text-brand-600 font-semibold text-sm shrink-0">
                        {formatCurrency(item.price, currency)}
                      </p>
                      <button
                        onClick={() => removeFromWishlist(item.id)}
                        className="text-slate-300 hover:text-red-400 transition text-lg shrink-0"
                        title="Remove from favorites"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "Addresses" && (
            <div className="bg-white p-6 rounded-xl shadow">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-semibold text-lg">Saved Addresses</h3>
                <div className="flex gap-2">
                  <button onClick={openNewAddressForm} className="text-sm bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 transition">+ Add Address</button>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                {addresses.length === 0 ? (
                  <div className="text-slate-400">No saved addresses yet. Add one to speed up checkout.</div>
                ) : (
                  addresses.map((addr) => (
                    <div key={addr.id} className="flex items-start justify-between p-4 rounded-lg border border-slate-100">
                      <div>
                        <p className="font-medium text-slate-800">{addr.name} — <span className="text-xs text-slate-500">{addr.phone}</span></p>
                        <p className="text-sm text-slate-600 mt-1">{addr.street}, {addr.city}, {addr.state} {addr.zipCode}</p>
                        <p className="text-xs text-slate-400 mt-1">{addr.country}</p>
                      </div>
                      <div className="flex flex-col gap-2 items-end">
                        <div className="flex gap-2">
                          <button onClick={() => startEditAddress(addr)} className="text-sm text-brand-600">Edit</button>
                          <button onClick={() => handleRemoveAddress(addr.id)} className="text-sm text-red-500">Remove</button>
                        </div>
                      </div>
                    </div>
                  ))
                )}

                {/* Address form */}
                <div className="mt-4 border-t pt-4">
                  <h4 className="font-semibold mb-2">{addrEditingId ? "Edit Address" : "Add New Address"}</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <input placeholder="Full name" value={addrForm.name} onChange={(e) => setAddrForm({ ...addrForm, name: e.target.value })} className="border rounded px-2 py-2" />
                    <input placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} className="border rounded px-2 py-2" />
                    <input placeholder="Street / flat / area" value={addrForm.street} onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })} className="border rounded px-2 py-2 col-span-2" />
                    <input placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="border rounded px-2 py-2" />
                    <input placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="border rounded px-2 py-2" />
                    <input placeholder="Zip code" value={addrForm.zipCode} onChange={(e) => setAddrForm({ ...addrForm, zipCode: e.target.value })} className="border rounded px-2 py-2" />
                    <input placeholder="Country" value={addrForm.country} onChange={(e) => setAddrForm({ ...addrForm, country: e.target.value })} className="border rounded px-2 py-2" />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button onClick={submitAddress} className="bg-brand-600 text-white px-4 py-2 rounded">Save address</button>
                    <button onClick={openNewAddressForm} className="px-4 py-2 rounded border">Clear</button>
                  </div>
                </div>

              </div>
            </div>
          )}

          {activeTab === "Transactions" && (
            <div className="bg-white p-6 rounded-xl shadow">
              <h3 className="font-semibold text-lg mb-6">Transactions</h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-100">
                    <th className="pb-3 font-medium">Item</th>
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {DUMMY_TRANSACTIONS.map((tx) => (
                    <tr key={tx.id} className="border-b border-slate-50">
                      <td className="py-3 font-medium text-slate-800">{tx.title}</td>
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          tx.type === "Sale" ? "bg-brand-50 text-brand-700" : "bg-blue-50 text-blue-700"
                        }`}>
                          {tx.type}
                        </span>
                      </td>
                      <td className="py-3 text-slate-400">{tx.date}</td>
                      <td className="py-3 text-right font-semibold text-slate-800">{tx.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "Orders" && (
            <div className="bg-white p-6 rounded-xl shadow">
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-semibold text-lg">Recent Orders</h3>
                <span className="text-sm text-slate-400">{orders.length} orders</span>
              </div>

              {orders.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <FileText size={48} className="mx-auto text-slate-300 mb-4" />
                  <p className="font-medium">No recent orders</p>
                  <p className="text-sm mt-1">Place an order from the cart to see it here</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((o) => (
                    <div key={o._id || o.id} className="border border-slate-100 rounded-xl p-4 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-slate-800">Order {o.orderNumber || o._id}</p>
                        <p className="text-xs text-slate-500 mt-1">{new Date(o.createdAt || o.createdAt).toLocaleString()}</p>
                        <p className="text-sm text-slate-600 mt-2">{o.items?.length || 0} items — {o.orderStatus || o.status || 'Processing'}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-slate-800">{o.totalAmount ? `$${o.totalAmount}` : o.totalAmount}</p>
                        <button onClick={() => navigate(`/order-status?order=${o._id || o.id}`)} className="text-sm text-brand-600 mt-2">View</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "Settings" && (
            <div className={`${darkMode ? "bg-slate-900 border border-slate-800" : "bg-white"} p-6 rounded-xl shadow`}>
              <h3 className="font-semibold text-lg mb-6">Settings</h3>
              <div className="flex flex-col gap-5 text-sm">

                <div className={`${darkMode ? "border-slate-800" : "border-slate-100"} flex items-center justify-between py-3 border-b`}>
                  <div>
                    <p className={`${darkMode ? "text-slate-100" : "text-slate-800"} font-medium`}>Email Notifications</p>
                    <p className={`${darkMode ? "text-slate-400" : "text-slate-400"} text-xs mt-0.5`}>Receive updates about your ads and messages</p>
                  </div>
                  <button
                    onClick={() => setNotifications(!notifications)}
                    className={`w-11 h-6 rounded-full transition-colors relative ${notifications ? "bg-brand-500" : "bg-slate-200"}`}
                  >
                    <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${notifications ? "left-6" : "left-1"}`} />
                  </button>
                </div>

                <div className={`${darkMode ? "border-slate-800" : "border-slate-100"} flex items-center justify-between py-3 border-b`}>
                  <div>
                    <p className={`${darkMode ? "text-slate-100" : "text-slate-800"} font-medium`}>Dark Mode</p>
                    <p className={`${darkMode ? "text-slate-400" : "text-slate-400"} text-xs mt-0.5`}>Switch to a darker interface</p>
                  </div>
                  <button
                    onClick={() => setGlobalDarkMode(!darkMode)}
                    className={`w-11 h-6 rounded-full transition-colors relative ${darkMode ? "bg-brand-500" : "bg-slate-200"}`}
                  >
                    <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${darkMode ? "left-6" : "left-1"}`} />
                  </button>
                </div>

                <div className={`${darkMode ? "border-slate-800" : "border-slate-100"} flex items-center justify-between py-3 border-b`}>
                  <div>
                    <p className={`${darkMode ? "text-slate-100" : "text-slate-800"} font-medium`}>Change Password</p>
                    <p className={`${darkMode ? "text-slate-400" : "text-slate-400"} text-xs mt-0.5`}>Update your account password</p>
                  </div>
                  <button className="text-brand-600 font-medium hover:underline">Update</button>
                </div>

                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium text-red-500">Delete Account</p>
                    <p className={`${darkMode ? "text-slate-400" : "text-slate-400"} text-xs mt-0.5`}>Permanently remove your account</p>
                  </div>
                  <button className="text-red-500 font-medium hover:underline">Delete</button>
                </div>

              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

