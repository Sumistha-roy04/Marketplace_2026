// Seller dashboard: stats, the seller's listings (edit, mark sold, delete) and incoming orders
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, IndianRupee, Package, ShoppingBag, Tag, Pencil, Trash2, CheckCircle2, RotateCcw, X } from "lucide-react";
import Header from "../../components/Header.jsx";
import { productAPI } from "../../services/api.js";
import { formatCurrency, getSelectedCurrency, subscribeCurrencyChange } from "../../utility/currency.js";
import { CONDITION_OPTIONS } from "../../constants/filters.js";

const STATUS_STYLES = {
  active: "bg-emerald-50 text-emerald-700",
  sold: "bg-slate-200 text-slate-700",
  inactive: "bg-amber-50 text-amber-700",
};

const ORDER_STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-700",
  processing: "bg-blue-50 text-blue-700",
  shipped: "bg-indigo-50 text-indigo-700",
  delivered: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-red-50 text-red-700",
};

function StatCard({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
        {icon} {label}
      </div>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function EditListingModal({ listing, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: listing.title || "",
    price: listing.price ?? "",
    condition: listing.condition || "Good",
    location: listing.location || "",
    description: listing.description || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const price = Number(form.price);
    if (!form.title.trim() || !Number.isFinite(price) || price < 0) {
      setError("Add a title and a price of 0 or more.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await productAPI.updateProduct(listing.id, {
        title: form.title.trim(),
        price,
        condition: form.condition,
        location: form.location.trim(),
        description: form.description.trim(),
      });
      onSaved(res.data.product);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't save changes. Please try again.");
      setSaving(false);
    }
  };

  const field = "mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="edit-title">
      <form onSubmit={save} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="edit-title" className="text-lg font-semibold text-slate-900">Edit listing</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-medium text-slate-700">
            Title
            <input className={field} value={form.title} onChange={set("title")} maxLength={100} required />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-medium text-slate-700">
              Price (₹)
              <input className={field} type="number" min="0" value={form.price} onChange={set("price")} required />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Condition
              <select className={field} value={form.condition} onChange={set("condition")}>
                {CONDITION_OPTIONS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <label className="block text-sm font-medium text-slate-700">
            Location
            <input className={field} value={form.location} onChange={set("location")} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Description
            <textarea className={`${field} h-28 resize-none`} value={form.description} onChange={set("description")} maxLength={2000} />
          </label>
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function MyAds() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [currency, setCurrency] = useState(() => getSelectedCurrency());
  const [tab, setTab] = useState("listings");
  const [data, setData] = useState({ stats: null, listings: [], orders: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => subscribeCurrencyChange(setCurrency), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await productAPI.getSellerDashboard();
      setData({ stats: res.data.stats, listings: res.data.listings || [], orders: res.data.orders || [] });
    } catch (err) {
      setError(err.response?.status === 401 ? "Log in to see your dashboard." : "Couldn't load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }
    load();
  }, [load, navigate]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  const replaceListing = (updated) => {
    setData((d) => ({
      ...d,
      listings: d.listings.map((l) => (l.id === updated.id ? { ...l, ...updated, views: l.views } : l)),
    }));
  };

  const setStatus = async (listing, status) => {
    setBusyId(listing.id);
    try {
      const res = await productAPI.updateProduct(listing.id, { status });
      replaceListing(res.data.product);
      load();
    } catch {
      setError("Couldn't update the listing. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const deleteListing = async (listing) => {
    if (!window.confirm(`Delete "${listing.title}"? This can't be undone.`)) return;
    setBusyId(listing.id);
    try {
      await productAPI.deleteProduct(listing.id);
      load();
    } catch {
      setError("Couldn't delete the listing. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  const { stats, listings, orders } = data;
  const money = (v) => formatCurrency(v, currency);

  return (
    <div className="min-h-screen bg-slate-50">
      <Header
        activePage="my-ads"
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        onPostAdClick={() => navigate("/post-ad")}
      />

      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Seller dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">Your listings, views and orders in one place</p>
          </div>
          <button onClick={() => navigate("/post-ad")} className="rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700">
            + Post new ad
          </button>
        </div>

        {error && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
            <button onClick={load} className="font-semibold hover:underline">Retry</button>
          </div>
        )}

        {stats && (
          <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-5">
            <StatCard icon={<Package size={14} />} label="Listings" value={stats.totalListings} />
            <StatCard icon={<Tag size={14} />} label="Active" value={stats.active} />
            <StatCard icon={<Eye size={14} />} label="Views" value={stats.totalViews} />
            <StatCard icon={<ShoppingBag size={14} />} label="Orders" value={stats.orders} />
            <StatCard icon={<IndianRupee size={14} />} label="Revenue" value={money(stats.revenue)} />
          </div>
        )}

        <div className="mb-4 flex gap-2 border-b border-slate-200" role="tablist">
          {[
            ["listings", `Listings (${listings.length})`],
            ["orders", `Orders (${orders.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition ${
                tab === key ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading && !stats ? (
          <div className="space-y-3" aria-hidden="true">
            {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />)}
          </div>
        ) : tab === "listings" ? (
          listings.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
              <p className="text-lg font-semibold text-slate-800">No ads posted yet</p>
              <p className="mt-1 text-sm text-slate-500">Post your first ad and it will show up here.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {listings.map((l) => (
                <li key={l.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
                  <img src={l.image} alt="" className="h-20 w-full rounded-xl object-cover sm:w-28" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-slate-900">{l.title}</p>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[l.status] || STATUS_STYLES.inactive}`}>
                        {l.status}
                      </span>
                      {l.featured && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">Featured</span>}
                    </div>
                    <p className="mt-1 font-bold text-brand-600">{money(l.price)}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><Eye size={12} /> {l.views} views</span>
                      <span>{l.category}</span>
                      <span>Posted {l.time}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => navigate(`/product/${l.id}`)} className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
                      View
                    </button>
                    <button onClick={() => setEditing(l)} className="flex items-center gap-1 rounded-lg bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
                      <Pencil size={14} /> Edit
                    </button>
                    {l.status === "sold" ? (
                      <button disabled={busyId === l.id} onClick={() => setStatus(l, "active")} className="flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50">
                        <RotateCcw size={14} /> Relist
                      </button>
                    ) : (
                      <button disabled={busyId === l.id} onClick={() => setStatus(l, "sold")} className="flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50">
                        <CheckCircle2 size={14} /> Mark sold
                      </button>
                    )}
                    <button disabled={busyId === l.id} onClick={() => deleteListing(l)} aria-label={`Delete ${l.title}`} className="rounded-lg bg-red-50 px-3 py-2 text-red-600 hover:bg-red-100 disabled:opacity-50">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center">
            <p className="text-lg font-semibold text-slate-800">No orders yet</p>
            <p className="mt-1 text-sm text-slate-500">When someone buys one of your items, it shows up here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{o.orderNumber}</p>
                      <p className="text-xs text-slate-500">{new Date(o.createdAt).toLocaleDateString()}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {o.buyer}
                      {o.city && <span className="block text-xs text-slate-500">{o.city}</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {o.items.map((i, idx) => <p key={idx}>{i.title} × {i.quantity}</p>)}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{money(o.amount)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${ORDER_STATUS_STYLES[o.orderStatus] || ""}`}>
                        {o.orderStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <EditListingModal
          listing={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            replaceListing(updated);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
