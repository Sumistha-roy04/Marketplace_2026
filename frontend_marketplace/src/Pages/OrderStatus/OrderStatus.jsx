import { Package } from "lucide-react";

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { jsPDF } from "jspdf";
import Header from "../../components/Header.jsx";
import { orderAPI } from "../../services/api.js";
import {
  getWishlistItems,
  subscribeMarketplaceStore,
} from "../../utility/marketplaceStore.js";
import {
  formatCurrency,
  getSelectedCurrency,
  subscribeCurrencyChange,
} from "../../utility/currency.js";

/**
 * OrderStatus page and related panels
 * ----------------------------------
 * This file contains the user-facing dashboard for order management:
 * - OverviewPanel: concise order summary
 * - RecentOrdersPanel: list of recent orders and items
 * - SavedItemsPanel: user's wishlist view
 * - SettingsPanel: local preference toggles (stored in localStorage)
 * - RightSidebar: quick receipt summary and PDF download
 * - SupportModal & OrderDetailModal: small UI modals for support and order detail
 *
 * Notes:
 * - All functions in this file are pure UI helpers or formatters and
 *   intentionally do not change application behavior.
 * - PDF generation is client-side only and uses jsPDF for a printable receipt.
 */

function formatCurrencyForPdf(amount, currency = "INR") {
  // Format numeric amounts for use in PDF receipts. Defaults to INR formatting.
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function getOrderAddressLines(order) {
  const address = order?.shippingAddress || {};
  const cityLine = [address.city, address.state, address.zipCode].filter(Boolean).join(", ");
  return [address.name, address.street, cityLine, address.country, address.phone].filter(Boolean);
}

function getOrderItemName(item, index) {
  return item?.product?.title || item?.title || `Item ${index + 1}`;
}

function getOrderItemQty(item) {
  return Number(item?.quantity ?? item?.qty ?? 1);
}

function getOrderItemAmount(item) {
  // Resolve the numeric amount for a single order item.
  return Number(item?.price || item?.product?.price || 0) * getOrderItemQty(item);
}

function buildReceiptPdf(order, currency) {
  // Build and immediately save a printable PDF receipt for the provided order.
  // This is a purely presentational operation — it reads order data and
  // formats it for printing. It does not modify application state.
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const left = 14;
  const right = pageWidth - 14;
  let y = 16;

  const addLine = (label, value, options = {}) => {
    const { bold = false, color = [31, 41, 55], valueColor = [17, 24, 39] } = options;
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(10);
    doc.setTextColor(...color);
    doc.text(label, left, y);
    doc.setTextColor(...valueColor);
    doc.text(String(value ?? "-"), right, y, { align: "right" });
    y += 7;
  };

  const items = Array.isArray(order.items) ? order.items : [];
  const totalAmount = Number(order.totalAmount || 0);
  const itemCount = items.reduce((sum, item) => sum + getOrderItemQty(item), 0);

  doc.setFillColor(13, 148, 136);
  doc.roundedRect(14, 12, pageWidth - 28, 24, 4, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Order Receipt", left + 2, 23);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`Order: ${order.orderNumber || order._id || "-"}`, left + 2, 29);
  doc.text(`Date: ${order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "-"}`, right - 2, 29, { align: "right" });

  y = 44;
  doc.setTextColor(17, 24, 39);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Order Summary", left, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  addLine("Items", String(itemCount));
  addLine("Status", String(order.orderStatus || "pending"));
  if (order.trackingNumber) {
    addLine("Tracking", order.trackingNumber);
  }

  y += 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Shipping Address", left, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const addressLines = getOrderAddressLines(order);
  if (addressLines.length === 0) {
    doc.text("Not provided", left, y);
    y += 6;
  } else {
    addressLines.forEach((line) => {
      doc.text(String(line), left, y);
      y += 6;
    });
  }

  y += 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Items", left, y);
  y += 6;

  items.forEach((item, index) => {
    const title = getOrderItemName(item, index);
    const qty = getOrderItemQty(item);
    const amount = getOrderItemAmount(item);
    const lines = doc.splitTextToSize(title, 110);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(lines, left, y);
    doc.setFont("helvetica", "normal");
    doc.text(`Qty: ${qty}`, left, y + 6);
    doc.setFont("helvetica", "bold");
    doc.text(formatCurrencyForPdf(amount, currency), right, y + 3, { align: "right" });
    y += Math.max(lines.length * 5, 12) + 6;
    if (index < items.length - 1) {
      doc.setDrawColor(229, 231, 235);
      doc.line(left, y - 1, right, y - 1);
    }
  });

  y += 2;
  doc.setDrawColor(229, 231, 235);
  doc.line(left, y, right, y);
  y += 6;

  const itemTotalRaw = items.reduce((sum, item) => sum + getOrderItemAmount(item), 0);
  const deliveryFee = itemTotalRaw > 500 ? 0 : 49;
  const platformFee = items.length > 0 ? 20 : 0;
  const gst = Math.round(itemTotalRaw * 0.05);

  addLine("Item Total", formatCurrencyForPdf(itemTotalRaw, currency));
  addLine("Delivery Charges", deliveryFee === 0 ? "Free" : formatCurrencyForPdf(deliveryFee, currency));
  addLine("Platform Fee", formatCurrencyForPdf(platformFee, currency));
  addLine("GST (5%)", formatCurrencyForPdf(gst, currency));

  y += 2;
  doc.setDrawColor(229, 231, 235);
  doc.line(left, y, right, y);
  y += 6;

  addLine("Total Paid", formatCurrencyForPdf(totalAmount, currency), { bold: true, valueColor: [13, 148, 136] });

  y += 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text("Generated from your order record.", left, y);

  doc.save(`receipt-${order.orderNumber || order._id || "order"}.pdf`);
}

/*
 * Presentational React panels and helpers
 * The following components are small, self-contained UI pieces used by
 * the main `OrderStatus` page. They intentionally limit responsibilities
 * to rendering and local formatting so they are easy to read and maintain.
 */

function OverviewPanel({ orders, wishlistItems }) {
  const latestOrder = orders[0] || null;

  // Render component UI
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-slate-900">Overview</h1>
        <p className="mt-1 text-sm text-slate-500">A concise summary of your order history.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Orders", value: orders.length, color: "text-brand-600" },
          { label: "Wishlist Items", value: wishlistItems.length, color: "text-purple-600" },
          { label: "Tracking Updates", value: orders.filter((order) => Boolean(order.trackingNumber)).length, color: "text-blue-600" },
        ].map((stat) => (
          <article key={stat.label} className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[0.78rem] font-bold uppercase tracking-[0.2em] text-slate-400">{stat.label}</p>
            <p className={`mt-2 text-4xl font-bold ${stat.color}`}>{stat.value}</p>
          </article>
        ))}
      </div>

      <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-[0.72rem] font-bold uppercase tracking-[0.24em] text-slate-400">Latest Order Summary</p>
        {latestOrder ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Order</p>
              <p className="mt-1 font-semibold text-slate-900">{latestOrder.orderNumber || latestOrder._id}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Status</p>
              <p className="mt-1 font-semibold capitalize text-slate-900">{latestOrder.orderStatus || "pending"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Total Paid</p>
              <p className="mt-1 font-semibold text-slate-900">{formatCurrency(latestOrder.totalAmount || 0, getSelectedCurrency())}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Items</p>
              <p className="mt-1 font-semibold text-slate-900">{(latestOrder.items || []).length}</p>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">No orders available yet.</p>
        )}
      </article>
    </section>
  );
}

function RecentOrdersPanel({ currency, orders = [] }) {
  const flattenedOrders = orders.flatMap((order) =>
    (order.items || []).map((item, index) => ({
      ...item,
      _orderId: order._id,
      _orderNumber: order.orderNumber,
      _orderStatus: order.orderStatus,
      _trackingNumber: order.trackingNumber,
      _createdAt: order.createdAt,
      _itemIndex: index,
    }))
  );

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-slate-900">Recent Orders</h1>
        <p className="mt-1 text-sm text-slate-500">Your confirmed orders appear here.</p>
      </div>

      <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-[0.72rem] font-bold uppercase tracking-[0.24em] text-slate-400">Order History</p>
        {orders.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-500">
            No orders found.
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {orders.map((order) => (
              <button
                key={order._id}
                onClick={() => window.dispatchEvent(new CustomEvent("openOrderDetail", { detail: { orderId: order._id } }))}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-left transition hover:border-brand-200 hover:bg-brand-50"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[0.72rem] font-bold uppercase tracking-[0.2em] text-brand-600">{order.orderNumber}</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{(order.items || []).length} item{(order.items || []).length !== 1 ? "s" : ""}</p>
                    <p className="mt-1 text-xs text-slate-500">{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : "-"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">{formatCurrency(order.totalAmount || 0, currency)}</p>
                    <p className="text-xs text-slate-500 capitalize">{order.orderStatus}</p>
                    {order.trackingNumber ? <p className="mt-1 text-xs font-medium text-brand-700">Tracking available</p> : null}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </article>

      <article className="rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.24em] text-slate-400">Order Items ({flattenedOrders.length})</p>
        </div>
        <div className="divide-y divide-slate-100 px-6">
          {flattenedOrders.length === 0 ? (
            <div className="py-7 text-center">
              <p className="text-[0.95rem] font-medium text-slate-700">No order items available.</p>
              <p className="mt-1 text-sm text-slate-500">Item details will appear once an order is placed.</p>
            </div>
          ) : (
            flattenedOrders.map((item, idx) => (
              <div key={`${item._orderId}_${idx}`} className="flex items-start justify-between gap-4 py-5">
                <div className="flex gap-4">
                  <div className="h-16 w-16 overflow-hidden rounded-2xl bg-linear-to-br from-brand-200 to-brand-500">
                    {item.image && <img src={item.image || item.images?.[0]?.url} alt={getOrderItemName(item, idx)} className="h-full w-full object-cover" />}
                  </div>
                  <div>
                    <p className="text-[0.72rem] font-bold uppercase tracking-[0.22em] text-brand-600">{item._orderNumber}</p>
                    <h3 className="mt-1 text-[1.02rem] font-semibold text-slate-900">{getOrderItemName(item, idx)}</h3>
                    <p className="mt-1 text-[0.76rem] text-slate-400">Qty: {getOrderItemQty(item)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[1.2rem] font-bold tracking-[-0.02em] text-slate-900">{formatCurrency(getOrderItemAmount(item), currency)}</p>
                  <button onClick={() => window.dispatchEvent(new CustomEvent("openOrderDetail", { detail: { orderId: item._orderId } }))} className="mt-1 text-[0.76rem] font-semibold text-brand-600 hover:text-brand-700">
                    View details
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </article>
    </section>
  );
}

function SavedItemsPanel({ wishlistItems, currency }) {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-slate-900">Wishlist</h1>
        <p className="mt-1 text-sm text-slate-500">{wishlistItems.length} item{wishlistItems.length !== 1 ? "s" : ""} saved for later.</p>
      </div>
      <article className="rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-6 py-4">
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.24em] text-slate-400">Saved Items ({wishlistItems.length})</p>
        </div>
        <div className="divide-y divide-slate-100 px-6">
          {wishlistItems.length === 0 ? (
            <div className="py-10 text-center">
              <Package size={48} className="mx-auto text-slate-300" />
              <p className="mt-3 text-[0.95rem] font-medium text-slate-700">No saved items yet.</p>
              <p className="mt-1 text-sm text-slate-500">Browse listings and add products you want to revisit later.</p>
              <Link to="/" className="mt-4 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-[0.85rem] font-semibold text-white transition hover:bg-brand-700">
                Browse Listings
              </Link>
            </div>
          ) : (
            wishlistItems.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 py-4">
                <div className="flex items-center gap-3">
                  <div className="h-14 w-14 overflow-hidden rounded-xl bg-slate-200">
                    {item.image && <img src={item.image || item.images?.[0]?.url} alt={item.title} className="h-full w-full object-cover" />}
                  </div>
                  <div>
                    <p className="text-[0.92rem] font-medium text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-500">{formatCurrency(item.price, currency)}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Saved</span>
              </div>
            ))
          )}
        </div>
      </article>
    </section>
  );
}

function SettingsPanel() {
  const SETTINGS_KEY = "marketplace_order_settings";

  const readSettings = () => {
    if (typeof window === "undefined") {
      return {
        orderUpdates: true,
        deliveryAlerts: true,
        promotionalEmails: false,
        receipts: true,
      };
    }

    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) {
        return {
          orderUpdates: true,
          deliveryAlerts: true,
          promotionalEmails: false,
          receipts: true,
        };
      }

      const parsed = JSON.parse(raw);
      return {
        orderUpdates: Boolean(parsed.orderUpdates),
        deliveryAlerts: Boolean(parsed.deliveryAlerts),
        promotionalEmails: Boolean(parsed.promotionalEmails),
        receipts: Boolean(parsed.receipts),
      };
    } catch {
      return {
        orderUpdates: true,
        deliveryAlerts: true,
        promotionalEmails: false,
        receipts: true,
      };
    }
  };

  const [settings, setSettings] = useState(() => readSettings());
  const [saved, setSaved] = useState(false);

  const toggleSetting = (key) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
    setSaved(false);
  };

  const saveSettings = () => {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1800);
    } catch (error) {
      console.error("Failed to save settings", error);
      alert("Unable to save preferences right now.");
    }
  };

  const resetSettings = () => {
    const defaults = {
      orderUpdates: true,
      deliveryAlerts: true,
      promotionalEmails: false,
      receipts: true,
    };

    setSettings(defaults);
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(defaults));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Manage how you receive order updates and account alerts.</p>
      </div>

      <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-[0.72rem] font-bold uppercase tracking-[0.24em] text-slate-400">Notification Preferences</p>
            <p className="mt-1 text-sm text-slate-500">These preferences are stored on this device.</p>
          </div>
          <span className="rounded-full bg-brand-50 px-3 py-1 text-[0.72rem] font-semibold text-brand-700">
            {saved ? "Saved" : "Unsaved changes"}
          </span>
        </div>

        <div className="mt-5 space-y-3">
          {[
            {
              key: "orderUpdates",
              label: "Order updates",
              desc: "Receive confirmation and order-status notifications.",
            },
            {
              key: "deliveryAlerts",
              label: "Delivery alerts",
              desc: "Get notified when your order is packed, shipped, or delivered.",
            },
            {
              key: "promotionalEmails",
              label: "Promotional emails",
              desc: "Receive offers and product recommendations.",
            },
            {
              key: "receipts",
              label: "Receipt emails",
              desc: "Send a copy of the receipt after an order is placed.",
            },
          ].map(({ key, label, desc }) => (
            <div key={key} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4">
              <div>
                <p className="text-[0.9rem] font-semibold text-slate-900">{label}</p>
                <p className="mt-1 text-[0.78rem] text-slate-500">{desc}</p>
              </div>
              <button
                onClick={() => toggleSetting(key)}
                className={`relative h-6 w-11 rounded-full transition-colors duration-200 ${settings[key] ? "bg-brand-500" : "bg-slate-300"}`}
                aria-label={label}
                type="button"
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-200 ${settings[key] ? "left-5" : "left-0.5"}`}
                />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={saveSettings}
            className="rounded-xl bg-brand-600 px-5 py-2.5 text-[0.88rem] font-semibold text-white transition hover:bg-brand-700"
          >
            Save Preferences
          </button>
          <button
            type="button"
            onClick={resetSettings}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-[0.88rem] font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Reset Defaults
          </button>
        </div>
      </article>
    </section>
  );
}

function RightSidebar({ orders = [], currency }) {
  const latestOrder = orders[0] || null;

  const handleDownloadReceipt = () => {
    if (!latestOrder) return;
    buildReceiptPdf(latestOrder, currency);
  };

  let itemTotal = 0;
  let deliveryFee = 0;
  let platformFee = 0;
  let gst = 0;
  let itemCount = 0;

  if (latestOrder) {
    itemTotal = (latestOrder.items || []).reduce((sum, item) => sum + getOrderItemAmount(item), 0);
    itemCount = (latestOrder.items || []).reduce((sum, item) => sum + getOrderItemQty(item), 0);
    deliveryFee = itemTotal > 500 ? 0 : 49;
    platformFee = latestOrder.items?.length > 0 ? 20 : 0;
    gst = Math.round(itemTotal * 0.05);
  }

  return (
    <aside className="space-y-5">
      <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-[0.72rem] font-bold uppercase tracking-[0.24em] text-slate-400">Receipt Summary</p>
        {latestOrder ? (
          <div className="mt-4 space-y-4">
            <div>
              <p className="text-[0.72rem] uppercase tracking-[0.2em] text-slate-400">Order Number</p>
              <p className="mt-1 text-[0.96rem] font-semibold text-slate-900">{latestOrder.orderNumber || latestOrder._id}</p>
            </div>

            <div>
              <p className="text-[0.72rem] uppercase tracking-[0.2em] text-slate-400">Order Status</p>
              <p className="mt-1 text-[0.96rem] font-semibold capitalize text-slate-900">{latestOrder.orderStatus || "pending"}</p>
            </div>

            {latestOrder.trackingNumber ? (
              <div>
                <p className="text-[0.72rem] uppercase tracking-[0.2em] text-slate-400">Tracking</p>
                <button onClick={() => window.dispatchEvent(new CustomEvent("openOrderDetail", { detail: { orderId: latestOrder._id } }))} className="mt-1 text-left text-[0.96rem] font-semibold text-brand-700">
                  {latestOrder.trackingNumber}
                </button>
              </div>
            ) : null}

            {getOrderAddressLines(latestOrder).length > 0 ? (
              <div>
                <p className="text-[0.72rem] uppercase tracking-[0.2em] text-slate-400">Shipping Address</p>
                <div className="mt-1 space-y-1 text-[0.88rem] text-slate-700">
                  {getOrderAddressLines(latestOrder).map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="rounded-2xl bg-slate-50 p-4 space-y-2">
              <div className="flex items-center justify-between text-[0.88rem] text-slate-600">
                <span>Item Total ({itemCount} items)</span>
                <span>{formatCurrency(itemTotal, currency)}</span>
              </div>
              <div className="flex items-center justify-between text-[0.88rem] text-slate-600">
                <span>Delivery Charges</span>
                <span className={deliveryFee === 0 ? "text-green-600 font-semibold" : ""}>{deliveryFee === 0 ? "Free" : formatCurrency(deliveryFee, currency)}</span>
              </div>
              <div className="flex items-center justify-between text-[0.88rem] text-slate-600">
                <span>Platform Fee</span>
                <span>{formatCurrency(platformFee, currency)}</span>
              </div>
              <div className="flex items-center justify-between text-[0.88rem] text-slate-600">
                <span>GST (5%)</span>
                <span>{formatCurrency(gst, currency)}</span>
              </div>
              <div className="mt-2 border-t border-slate-200 pt-3 flex items-center justify-between">
                <span className="text-[0.9rem] font-semibold text-slate-900">Total Paid</span>
                <span className="text-[1.15rem] font-bold text-slate-900">{formatCurrency(latestOrder.totalAmount || 0, currency)}</span>
              </div>
            </div>

            <button onClick={handleDownloadReceipt} className="w-full rounded-xl bg-brand-600 px-4 py-3 text-[0.85rem] font-semibold text-white transition hover:bg-brand-700">
              Download Receipt PDF
            </button>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            No order data available yet.
          </div>
        )}
      </article>
    </aside>
  );
}

const NAV_TABS = [
  { id: "overview", label: "Overview" },
  { id: "recent-orders", label: "Recent Orders" },
  { id: "saved-items", label: "Saved Items" },
  { id: "settings", label: "Settings" },
];

export default function OrderStatus() {
  /**
   * `OrderStatus` - main exported page component
   * Renders the dashboard layout and coordinates the child panels. This
   * component fetches the user's orders once on mount and listens for
   * local store changes to refresh the wishlist.
   */
  const [activeTab, setActiveTab] = useState("recent-orders");
  const [orders, setOrders] = useState([]);
  const [wishlistItems, setWishlistItems] = useState(() => getWishlistItems());
  const [currency, setCurrency] = useState(() => getSelectedCurrency());
  const [showSupportPanel, setShowSupportPanel] = useState(false);

  // Setup component side effects
  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await orderAPI.getUserOrders();
        if (res?.data?.orders) {
          setOrders(res.data.orders);
        }
      } catch (e) {
        console.warn("Failed to load orders", e);
      }
    };

    const refreshWishlist = () => {
      setWishlistItems(getWishlistItems());
    };

    fetchOrders();
    refreshWishlist();

    return subscribeMarketplaceStore(refreshWishlist);
  }, []);

  useEffect(() => subscribeCurrencyChange(setCurrency), []);

  return (
    <div className="min-h-screen bg-white">
      <Header activePage="order-status" />
      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-8 xl:grid-cols-[240px_1fr_320px]">
        <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
              AC
            </div>
            <div>
              <p className="text-[0.92rem] font-semibold text-slate-900">Account</p>
              <p className="text-[0.78rem] text-slate-500">Member</p>
            </div>
          </div>
          <p className="mt-5 text-[0.73rem] font-bold uppercase tracking-[0.24em] text-brand-600">Dashboard</p>
          <nav className="mt-3 space-y-1 text-[0.9rem]">
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full rounded-xl px-3 py-2 text-left transition cursor-pointer ${
                    isActive
                      ? "bg-brand-50 font-semibold text-brand-700 ring-1 ring-brand-200"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
          <div className="mt-8 rounded-2xl bg-slate-50 p-4">
            <p className="text-[0.85rem] font-semibold text-slate-800">Need assistance?</p>
            <p className="mt-1 text-[0.78rem] text-slate-500">Open support options for help with your account or order.</p>
            <button
              onClick={() => setShowSupportPanel(true)}
              className="mt-3 block w-full rounded-xl bg-brand-600 px-3 py-2 text-center text-[0.82rem] font-semibold text-white transition hover:bg-brand-700"
            >
              Contact Support
            </button>
          </div>
        </aside>

        {activeTab === "overview" && <OverviewPanel orders={orders} wishlistItems={wishlistItems} />}
        {activeTab === "recent-orders" && <RecentOrdersPanel currency={currency} orders={orders} />}
        {activeTab === "saved-items" && <SavedItemsPanel wishlistItems={wishlistItems} currency={currency} />}
        {activeTab === "settings" && <SettingsPanel />}

        <RightSidebar orders={orders} currency={currency} />

        {showSupportPanel && (
          <SupportModal onClose={() => setShowSupportPanel(false)} />
        )}
      </main>

      <OrderDetailModal />
    </div>
  );
}

  function SupportModal({ onClose }) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Support Options</h3>
              <p className="mt-1 text-sm text-slate-500">Choose the most convenient way to reach us.</p>
            </div>
            <button onClick={onClose} className="text-slate-500 hover:text-slate-900">Close</button>
          </div>

          <div className="mt-5 space-y-3">
            <a
              href="mailto:support@marketplace.local"
              className="block rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-900 transition hover:border-brand-200 hover:bg-brand-50"
            >
              Email support@marketplace.local
            </a>
            <a
              href="tel:+910000000000"
              className="block rounded-xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-900 transition hover:border-brand-200 hover:bg-brand-50"
            >
              Call +91 00000 00000
            </a>
            <Link
              to="/contact"
              className="block rounded-xl bg-brand-600 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              Open Contact Page
            </Link>
          </div>
        </div>
      </div>
    );
  }

function OrderDetailModal() {
  const [open, setOpen] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [order, setOrder] = useState(null);

  // Setup component side effects
  useEffect(() => {
    const handler = (e) => {
      const id = e.detail?.orderId;
      if (id) {
        setOrderId(id);
        setOpen(true);
      }
    };

    window.addEventListener("openOrderDetail", handler);
    return () => window.removeEventListener("openOrderDetail", handler);
  }, []);

  // Setup component side effects
  useEffect(() => {
    if (!orderId) return;

    let mounted = true;

    const load = async () => {
      try {
        const res = await orderAPI.getOrderById(orderId);
        if (mounted && res?.data?.order) {
          setOrder(res.data.order);
        }
      } catch (e) {
        console.warn("Failed to fetch order detail", e);
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, [orderId]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Order Details</h3>
            <p className="mt-1 text-sm text-slate-500">Verified order record</p>
          </div>
          <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-900">
            Close
          </button>
        </div>

        {!order ? (
          <p className="mt-6 text-sm text-slate-500">Loading order details...</p>
        ) : (
          <div className="mt-6 space-y-6">
            <section className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Order Number</p>
                <p className="mt-1 font-semibold text-slate-900">{order.orderNumber || order._id}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Status</p>
                <p className="mt-1 font-semibold capitalize text-slate-900">{order.orderStatus || "pending"}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Total Paid</p>
                <p className="mt-1 font-semibold text-slate-900">{formatCurrency(order.totalAmount || 0, getSelectedCurrency())}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Tracking</p>
                <p className="mt-1 font-semibold text-slate-900">{order.trackingNumber || "Not available"}</p>
              </div>
            </section>

            <section>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Shipping Address</p>
              {getOrderAddressLines(order).length > 0 ? (
                <div className="mt-2 space-y-1 text-sm text-slate-700">
                  {getOrderAddressLines(order).map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-500">Not provided</p>
              )}
            </section>

            <section>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Items</p>
              <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
                {(order.items || []).map((item, index) => (
                  <div key={index} className="flex items-start justify-between gap-4 p-4">
                    <div>
                      <p className="font-medium text-slate-900">{getOrderItemName(item, index)}</p>
                      <p className="mt-1 text-xs text-slate-500">Qty: {getOrderItemQty(item)}</p>
                    </div>
                    <p className="font-semibold text-slate-900">{formatCurrency(getOrderItemAmount(item), getSelectedCurrency())}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

