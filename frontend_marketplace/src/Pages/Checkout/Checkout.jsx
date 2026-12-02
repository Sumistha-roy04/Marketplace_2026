// Checkout view
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import Header from "../../components/Header.jsx";

import {
  formatCurrency,
  getSelectedCurrency,
  subscribeCurrencyChange,
} from "../../utility/currency.js";

import {
  getCartItems,
  updateCartQty,
  removeFromCart,
  clearCartItems,
  subscribeMarketplaceStore,
  getAddresses,
} from "../../utility/marketplaceStore.js";
import { orderAPI, paymentAPI } from "../../services/api.js";
import { openRazorpayCheckout } from "../../utility/razorpay.js";

/**
 * Checkout page
 * -------------
 * Presents the local cart, address selection and a server-side order
 * preview. The checkout flow defers authoritative pricing to the backend
 * via `orderAPI.previewOrder` before creating an order. Comments added
 * here are non-functional and intended to clarify responsibilities.
 */

export default function Checkout() {
  const navigate = useNavigate();

  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [payments, setPayments] = useState({ enabled: false, testMode: false });
  const [placing, setPlacing] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  // Is online payment switched on? Default to it when it is.
  useEffect(() => {
    paymentAPI
      .getConfig()
      .then((res) => {
        setPayments({ enabled: Boolean(res.data.enabled), testMode: Boolean(res.data.testMode) });
        if (res.data.enabled) setPaymentMethod("razorpay");
      })
      .catch(() => {});
  }, []);
  const [serverTotals, setServerTotals] = useState(null);

  const [currency, setCurrency] = useState(() =>
    getSelectedCurrency()
  );

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);

  const [showAddressPicker, setShowAddressPicker] =
    useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    street: "",
    city: "",
    state: "",
    zipCode: "",
  });

  // Currency sync
  useEffect(() => {
    return subscribeCurrencyChange(setCurrency);
  }, []);

  // Cart sync
  useEffect(() => {
    const loadCart = () => {
      const items = getCartItems().map((item) => ({
        ...item,
        qty: item.qty || 1,
      }));

      setCart(items);
    };

    loadCart();

    const unsubscribe =
      subscribeMarketplaceStore(loadCart);

    return unsubscribe;
  }, []);

  // Address sync
  useEffect(() => {
    const refreshAddresses = () => {
      const latestAddresses = getAddresses();

      setAddresses(latestAddresses);

      if (latestAddresses.length > 0) {
        const selected =
          latestAddresses.find(
            (a) =>
              String(a.id) ===
              String(selectedAddressId)
          ) ||
          latestAddresses.find((a) => a.isDefault) ||
          latestAddresses[0];

        if (selected) {
          setSelectedAddressId(selected.id);

          setForm({
            name: selected.name || "",
            email: selected.email || "",
            phone: selected.phone || "",
            street: selected.street || "",
            city: selected.city || "",
            state: selected.state || "",
            zipCode: selected.zipCode || "",
          });
        }
      }
    };

    refreshAddresses();

    const unsubscribe =
      subscribeMarketplaceStore(
        refreshAddresses
      );

    window.addEventListener(
      "storage",
      refreshAddresses
    );

    return () => {
      unsubscribe();

      window.removeEventListener(
        "storage",
        refreshAddresses
      );
    };
  }, [selectedAddressId]);

  // Bill calculations
  const itemTotal = cart.reduce(
    (sum, item) =>
      sum + (item.price || 0) * (item.qty || 1),
    0
  );

  const deliveryFee =
    cart.length === 0
      ? 0
      : itemTotal > 500
      ? 0
      : 49;

  const platformFee =
    cart.length === 0 ? 0 : 20;

  const gst = Math.round(itemTotal * 0.05);

  const total =
    itemTotal +
    deliveryFee +
    platformFee +
    gst;

  // Request server-side preview for authoritative totals
  useEffect(() => {
    let mounted = true;

    const fetchPreview = async () => {
      if (cart.length === 0) {
        setServerTotals(null);
        return;
      }

      const payload = {
        items: cart.map((item) => ({
          product: item.id,
          title: item.title,
          image: item.image,
          quantity: item.qty,
          price: item.price,
        })),
        shippingAddress: { ...form, country: 'India' },
        paymentMethod,
        preview: true,
      };

      try {
        const res = await orderAPI.previewOrder(payload);
        if (!mounted) return;
        if (res?.data?.totals) {
          setServerTotals(res.data.totals);
        }
      } catch (e) {
        console.warn('Order preview failed', e);
        setServerTotals(null);
      }
    };

    fetchPreview();

    return () => {
      mounted = false;
    };
  }, [cart, form, paymentMethod]);

  // Quantity controls
  const handleQuantityChange = (
    itemId,
    action
  ) => {
    const item = cart.find(
      (item) =>
        String(item.id) === String(itemId)
    );

    if (!item) return;

    if (action === "decrease") {
      if (item.qty <= 1) {
        removeFromCart(itemId);
      } else {
        updateCartQty(itemId, -1);
      }
    }

    if (action === "increase") {
      updateCartQty(itemId, 1);
    }
  };

  // Remove item
  const handleRemoveItem = (itemId) => {
    removeFromCart(itemId);
  };

  const orderPayload = () => ({
    items: cart.map((item) => ({
      product: item.id,
      title: item.title,
      image: item.image,
      quantity: item.qty,
      price: item.price,
    })),
    shippingAddress: { ...form, country: "India" },
  });

  const finishOrder = (orderId) => {
    clearCartItems();
    setCart([]);
    navigate(`/order-status?order=${orderId}`);
  };

  const payOnline = async () => {
    const res = await paymentAPI.createRazorpayOrder(orderPayload());
    const { orderId, orderNumber, razorpay } = res.data;
    let result;
    try {
      result = await openRazorpayCheckout({
        keyId: razorpay.keyId,
        orderId: razorpay.orderId,
        amount: razorpay.amount,
        currency: razorpay.currency,
        description: `Order ${orderNumber}`,
        prefill: { name: form.name, email: form.email, contact: form.phone },
      });
    } catch (err) {
      // Payment failed inside Razorpay; cancel the unpaid order and let the buyer try again
      paymentAPI.cancel(orderId).catch(() => {});
      throw err;
    }
    if (result.dismissed) {
      paymentAPI.cancel(orderId).catch(() => {});
      setCheckoutError("Payment cancelled. Your cart is still here.");
      return;
    }
    await paymentAPI.verify({ orderId, ...result });
    finishOrder(orderId);
  };

  const payOnDelivery = async () => {
    const res = await orderAPI.createOrder({ ...orderPayload(), paymentMethod: "cod" });
    const id = res.data?.order?._id || res.data?.order?.id;
    if (!id) throw new Error(res.data?.message || "Checkout failed");
    finishOrder(id);
  };

  const handleCheckout = async () => {
    setCheckoutError("");
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }
    if (cart.length === 0) {
      setCheckoutError("Your cart is empty.");
      return;
    }
    const missing = ["name", "phone", "street", "city", "zipCode"].filter((f) => !String(form[f] || "").trim());
    if (missing.length) {
      setCheckoutError("Please fill in your delivery address first.");
      return;
    }

    setPlacing(true);
    try {
      if (paymentMethod === "razorpay") await payOnline();
      else await payOnDelivery();
    } catch (error) {
      setCheckoutError(error.response?.data?.message || error.message || "Something went wrong. Please try again.");
    } finally {
      setPlacing(false);
    }
  };

  // Render component UI
  return (
    <div className="min-h-screen bg-slate-50">
      <Header />

      <div className="max-w-2xl mx-auto px-4 py-8 pb-24">

        {/* ORDER SUMMARY */}

        <SectionHeader
          step="1"
          title="Order summary"
        >
          <span className="ml-auto text-xs bg-green-50 text-green-700 font-medium px-2.5 py-0.5 rounded-full">
            {cart.length} items
          </span>
        </SectionHeader>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 mb-6">

          {cart.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">
              Your cart is empty
            </p>
          ) : (
            cart.map((item, i) => (
              <div
                key={item.id || i}
                className="flex items-center gap-4 p-4"
              >
                {item.image ? (
                  <img
                    src={item.image || item.images?.[0]?.url}
                    alt={item.title}
                    className="w-16 h-16 rounded-lg object-cover border"
                  />
                ) : (
                  <div className="w-16 h-16 bg-slate-100 rounded-lg flex items-center justify-center">
                    📦
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    {item.title}
                  </p>

                  <p className="text-xs text-slate-500 mt-1">
                    {formatCurrency(
                      item.price,
                      currency
                    )}
                  </p>
                </div>

                {/* Qty */}

                <div className="flex items-center gap-2 bg-slate-100 rounded-lg p-1">

                  <button
                    onClick={() =>
                      handleQuantityChange(
                        item.id,
                        "decrease"
                      )
                    }
                    className="w-8 h-8 flex items-center justify-center bg-white border rounded text-slate-600 hover:bg-slate-50"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M20 12H4"></path></svg>
                  </button>

                  <span className="w-6 text-center text-sm font-medium">
                    {item.qty || 1}
                  </span>

                  <button
                    onClick={() =>
                      handleQuantityChange(
                        item.id,
                        "increase"
                      )
                    }
                    className="w-8 h-8 flex items-center justify-center bg-white border rounded text-slate-600 hover:bg-slate-50"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4"></path></svg>
                  </button>
                </div>

                <span className="text-sm font-semibold min-w-max">
                  {formatCurrency(
                    item.price *
                      (item.qty || 1),
                    currency
                  )}
                </span>

                <button
                  onClick={() =>
                    handleRemoveItem(item.id)
                  }
                  className="text-red-500 hover:text-red-700 text-sm font-medium"
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>

        {/* BILL SUMMARY */}

        <SectionHeader
          step="2"
          title="Bill summary"
        />

        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 space-y-2.5">

          <BillRow
            label={`Item total (${cart.length} items)`}
            value={formatCurrency(
              itemTotal,
              currency
            )}
          />

          <BillRow
            label="Delivery charges"
            value={
              deliveryFee === 0
                ? "Free"
                : formatCurrency(
                    deliveryFee,
                    currency
                  )
            }
            green={deliveryFee === 0}
          />

          <BillRow
            label="Platform fee"
            value={formatCurrency(
              platformFee,
              currency
            )}
          />

          <BillRow
            label="GST (5%)"
            value={formatCurrency(
              gst,
              currency
            )}
          />

          <div className="border-t pt-3 flex justify-between text-base font-semibold">
            <span>Total payable</span>

            <span>
                  {formatCurrency(
                    serverTotals?.totalAmount ?? total,
                    currency
                  )}
                </span>
          </div>
        </div>

        {/* ADDRESS */}

        <SectionHeader
          step="3"
          title="Delivery address"
        />

        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6">

          {addresses.length === 0 ? (
            <div>
              <p className="text-sm text-slate-600">
                No saved addresses yet.
              </p>

              <button
                onClick={() =>
                  navigate(
                    "/account?tab=Addresses"
                  )
                }
                className="mt-4 bg-brand-600 text-white px-4 py-2 rounded-xl"
              >
                Add Address
              </button>
            </div>
          ) : (
            <>
              {(() => {
                const current =
                  addresses.find(
                    (a) =>
                      String(a.id) ===
                      String(
                        selectedAddressId
                      )
                  ) ||
                  addresses[0];

                if (!current) return null;

                return (
                  <div className="flex items-start justify-between">

                    <div>
                      <p className="font-semibold text-slate-800">
                        {current.name}
                      </p>

                      <p className="text-sm text-slate-600 mt-1">
                        {current.street},{" "}
                        {current.city},{" "}
                        {current.state}{" "}
                        {current.zipCode}
                      </p>

                      <p className="text-sm text-slate-500 mt-1">
                        Phone:{" "}
                        {current.phone}
                      </p>
                    </div>

                    <button
                      onClick={() =>
                        setShowAddressPicker(
                          !showAddressPicker
                        )
                      }
                      className="text-sm text-brand-600"
                    >
                      Change
                    </button>
                  </div>
                );
              })()}

              {/* Picker */}

              {showAddressPicker && (
                <div className="mt-5 space-y-3">

                  {addresses.map((a) => (
                    <label
                      key={a.id}
                      className={`flex items-start justify-between p-3 rounded-xl border cursor-pointer ${
                        String(
                          selectedAddressId
                        ) === String(a.id)
                          ? "border-brand-600 bg-brand-50"
                          : "border-slate-200"
                      }`}
                    >
                      <div>
                        <p className="font-medium text-slate-800">
                          {a.name}
                        </p>

                        <p className="text-sm text-slate-600">
                          {a.street},{" "}
                          {a.city},{" "}
                          {a.state}
                        </p>
                      </div>

                      <input
                        type="radio"
                        checked={
                          String(
                            selectedAddressId
                          ) ===
                          String(a.id)
                        }
                        onChange={() =>
                          setSelectedAddressId(
                            a.id
                          )
                        }
                      />
                    </label>
                  ))}

                  <div className="flex gap-3 pt-2">

                    <button
                      onClick={() =>
                        setShowAddressPicker(
                          false
                        )
                      }
                      className="px-4 py-2 border rounded-lg"
                    >
                      Cancel
                    </button>

                    <button
                      onClick={() =>
                        navigate(
                          "/account?tab=Addresses"
                        )
                      }
                      className="ml-auto px-4 py-2 text-sm font-semibold text-brand-700 border border-brand-500 rounded-xl hover:bg-brand-50 active:scale-95 transition-all duration-200"
                    >
                      Edit or add addresses
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* PAYMENT */}

        <SectionHeader
          step="4"
          title="Payment method"
        />

        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6">

          <div className="space-y-3">
            {payments.enabled && (
              <PaymentOption
                selected={paymentMethod === "razorpay"}
                onSelect={() => setPaymentMethod("razorpay")}
                title="Pay online"
                subtitle="UPI, cards, net banking and wallets through Razorpay"
                badge={payments.testMode ? "Test mode" : null}
              />
            )}
            <PaymentOption
              selected={paymentMethod === "cod"}
              onSelect={() => setPaymentMethod("cod")}
              title="Cash on delivery"
              subtitle="Pay the seller when your order arrives"
            />
          </div>
          {payments.enabled && payments.testMode && paymentMethod === "razorpay" && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Test mode: no real money moves. Use Razorpay&apos;s test UPI ID success@razorpay or a test card from Razorpay&apos;s docs.
            </p>
          )}
        </div>

        {/* PLACE ORDER */}

        {checkoutError && (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{checkoutError}</p>
        )}
        <button
          onClick={handleCheckout}
          disabled={cart.length === 0 || placing}
          className="w-full bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white h-12 rounded-xl font-semibold"
        >
          {placing
            ? "Processing…"
            : `${paymentMethod === "razorpay" ? "Pay" : "Place order"} · ${formatCurrency(serverTotals?.totalAmount ?? total, currency)}`}
        </button>
      </div>
    </div>
  );
}

/* COMPONENTS */

function PaymentOption({ selected, onSelect, title, subtitle, badge }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
        selected ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <span className={`h-4 w-4 flex-shrink-0 rounded-full border-2 ${selected ? "border-brand-600 bg-brand-600 ring-2 ring-inset ring-white" : "border-slate-300"}`} />
      <span className="flex-1">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          {title}
          {badge && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">{badge}</span>}
        </span>
        <span className="block text-xs text-slate-500">{subtitle}</span>
      </span>
    </button>
  );
}

function SectionHeader({
  step,
  title,
  children,
}) {
  return (
    <div className="flex items-center gap-2 mb-3">

      <span className="w-6 h-6 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center">
        {step}
      </span>

      <h2 className="text-sm font-semibold text-slate-900 uppercase">
        {title}
      </h2>

      {children}
    </div>
  );
}

function BillRow({
  label,
  value,
  green,
}) {
  return (
    <div className="flex justify-between text-sm">

      <span className="text-slate-600">
        {label}
      </span>

      <span
        className={
          green
            ? "text-green-600 font-semibold"
            : "text-slate-900 font-medium"
        }
      >
        {value}
      </span>
    </div>
  );
}
