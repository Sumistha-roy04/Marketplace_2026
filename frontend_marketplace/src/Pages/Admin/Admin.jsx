// Admin panel: overview numbers plus moderation of listings, users and orders.
// The server checks the admin role on every request; this page only hides itself from others.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Star } from "lucide-react";
import Header from "../../components/Header.jsx";
import { adminAPI, orderAPI } from "../../services/api.js";
import { formatCurrency } from "../../utility/currency.js";

const TABS = ["overview", "listings", "users", "orders"];
const PRODUCT_STATUSES = ["active", "inactive", "sold", "archived"];
const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"];

const badge = {
  active: "bg-emerald-50 text-emerald-700",
  inactive: "bg-amber-50 text-amber-700",
  sold: "bg-slate-200 text-slate-700",
  archived: "bg-red-50 text-red-700",
  pending: "bg-amber-50 text-amber-700",
  processing: "bg-blue-50 text-blue-700",
  shipped: "bg-indigo-50 text-indigo-700",
  delivered: "bg-emerald-50 text-emerald-700",
  cancelled: "bg-red-50 text-red-700",
};

const inputClass = "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500";

function Pager({ page, totalPages, onPage }) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-end gap-2 text-sm">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-40">Previous</button>
      <span className="text-slate-500">Page {page} of {totalPages}</span>
      <button disabled={page >= totalPages} onClick={() => onPage(page + 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-40">Next</button>
    </div>
  );
}

// Loads one paginated admin list and reloads when its filters change
function useAdminList(fetcher, filters) {
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ rows: [], total: 0, totalPages: 1, loading: true, error: "" });
  const key = JSON.stringify(filters);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const res = await fetcher({ ...JSON.parse(key), page });
      const d = res.data;
      setState({ rows: d.products || d.users || d.orders || [], total: d.total, totalPages: d.totalPages, loading: false, error: "" });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: err.response?.data?.message || "Couldn't load this list." }));
    }
  }, [fetcher, key, page]);

  useEffect(() => {
    setPage(1);
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  const patchRow = (id, change) =>
    setState((s) => ({ ...s, rows: s.rows.map((r) => (r.id === id ? { ...r, ...change } : r)) }));

  return { ...state, page, setPage, reload: load, patchRow };
}

function Overview() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminAPI.getStats().then((r) => setStats(r.data.stats)).catch(() => setError("Couldn't load stats."));
  }, []);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!stats) return <div className="h-32 animate-pulse rounded-2xl bg-white" />;

  const cards = [
    ["Users", stats.users],
    ["Listings", stats.products.total],
    ["Active listings", stats.products.active],
    ["Orders", stats.orders.total],
    ["Pending orders", stats.orders.pending],
    ["Revenue", formatCurrency(stats.revenue, "INR")],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {cards.map(([label, value]) => (
        <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
      ))}
    </div>
  );
}

function Listings() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [applied, setApplied] = useState({});
  const list = useAdminList(adminAPI.getProducts, applied);
  const [error, setError] = useState("");

  const moderate = async (row, change) => {
    setError("");
    try {
      const res = await adminAPI.moderateProduct(row.id, change);
      list.patchRow(row.id, res.data.product);
    } catch (err) {
      setError(err.response?.data?.message || "Update failed.");
    }
  };

  return (
    <div>
      <form
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setApplied({ search: search.trim() || undefined, status: status || undefined });
        }}
      >
        <input className={`${inputClass} flex-1`} placeholder="Search titles" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {PRODUCT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Filter</button>
      </form>
      {(error || list.error) && <p className="mb-3 text-sm text-red-600" role="alert">{error || list.error}</p>}
      <p className="mb-2 text-sm text-slate-500">{list.total} listings</p>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-4 py-3">Listing</th><th className="px-4 py-3">Seller</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Featured</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.rows.map((p) => (
              <tr key={p.id} className={list.loading ? "opacity-50" : ""}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <img src={p.image} alt="" className="h-10 w-14 rounded object-cover" />
                    <div>
                      <a href={`/product/${p.id}`} className="font-medium text-slate-900 hover:text-brand-700">{p.title}</a>
                      <p className="text-xs text-slate-500">{p.category} · {p.views} views</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-700">{p.seller?.name || "Unknown"}<span className="block text-xs text-slate-500">{p.seller?.email}</span></td>
                <td className="px-4 py-3 font-semibold">{formatCurrency(p.price, "INR")}</td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Status of ${p.title}`}
                    className={`rounded-full px-2 py-1 text-xs font-semibold capitalize ${badge[p.status]}`}
                    value={p.status}
                    onChange={(e) => moderate(p, { status: e.target.value })}
                  >
                    {PRODUCT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => moderate(p, { featured: !p.featured })}
                    aria-pressed={p.featured}
                    className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${p.featured ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                  >
                    <Star size={12} className={p.featured ? "fill-white" : ""} /> {p.featured ? "Featured" : "Feature"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={list.page} totalPages={list.totalPages} onPage={list.setPage} />
    </div>
  );
}

function Users() {
  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState({});
  const list = useAdminList(adminAPI.getUsers, applied);
  const [error, setError] = useState("");

  const toggle = async (u) => {
    const action = u.isActive ? "Suspend" : "Restore";
    if (!window.confirm(`${action} ${u.name} (${u.email})?`)) return;
    setError("");
    try {
      const res = await adminAPI.setUserActive(u.id, !u.isActive);
      list.patchRow(u.id, res.data.user);
    } catch (err) {
      setError(err.response?.data?.message || "Update failed.");
    }
  };

  return (
    <div>
      <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); setApplied({ search: search.trim() || undefined }); }}>
        <input className={`${inputClass} flex-1`} placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Search</button>
      </form>
      {(error || list.error) && <p className="mb-3 text-sm text-red-600" role="alert">{error || list.error}</p>}
      <p className="mb-2 text-sm text-slate-500">{list.total} users</p>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Account</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.rows.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3"><p className="font-medium text-slate-900">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></td>
                <td className="px-4 py-3 capitalize">{u.role === "admin" ? <span className="flex items-center gap-1 font-semibold text-brand-700"><ShieldCheck size={14} /> admin</span> : u.role}</td>
                <td className="px-4 py-3 text-slate-600">{new Date(u.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  {u.role === "admin" ? (
                    <span className="text-xs text-slate-400">—</span>
                  ) : (
                    <button
                      onClick={() => toggle(u)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${u.isActive ? "bg-red-50 text-red-700 hover:bg-red-100" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"}`}
                    >
                      {u.isActive ? "Suspend" : "Restore"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={list.page} totalPages={list.totalPages} onPage={list.setPage} />
    </div>
  );
}

function Orders() {
  const [status, setStatus] = useState("");
  const filters = status ? { status } : {};
  const list = useAdminList(adminAPI.getOrders, filters);
  const [error, setError] = useState("");

  const update = async (o, change) => {
    setError("");
    try {
      await orderAPI.updateOrderStatus(o.id, change);
      list.patchRow(o.id, change);
    } catch (err) {
      setError(err.response?.data?.message || "Update failed.");
    }
  };

  return (
    <div>
      <div className="mb-4 flex gap-2">
        <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All orders</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      {(error || list.error) && <p className="mb-3 text-sm text-red-600" role="alert">{error || list.error}</p>}
      <p className="mb-2 text-sm text-slate-500">{list.total} orders</p>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Buyer</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Tracking</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.rows.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3"><p className="font-medium">{o.orderNumber}</p><p className="text-xs text-slate-500">{new Date(o.createdAt).toLocaleDateString()} · {o.itemCount} items</p></td>
                <td className="px-4 py-3">{o.buyer?.name}<span className="block text-xs text-slate-500">{o.buyer?.email}</span></td>
                <td className="px-4 py-3 font-semibold">{formatCurrency(o.totalAmount, "INR")}</td>
                <td className="px-4 py-3 capitalize text-slate-600">{o.paymentStatus}</td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Status of ${o.orderNumber}`}
                    className={`rounded-full px-2 py-1 text-xs font-semibold capitalize ${badge[o.orderStatus]}`}
                    value={o.orderStatus}
                    onChange={(e) => update(o, { orderStatus: e.target.value })}
                  >
                    {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <input
                    aria-label={`Tracking number for ${o.orderNumber}`}
                    defaultValue={o.trackingNumber}
                    placeholder="Add tracking"
                    maxLength={60}
                    onBlur={(e) => e.target.value !== o.trackingNumber && update(o, { trackingNumber: e.target.value })}
                    className="w-32 rounded border border-slate-200 px-2 py-1 text-xs"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={list.page} totalPages={list.totalPages} onPage={list.setPage} />
    </div>
  );
}

export default function Admin() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [allowed, setAllowed] = useState(null);

  // Ask the server whether this user is an admin before showing anything
  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }
    adminAPI.getStats().then(() => setAllowed(true)).catch(() => setAllowed(false));
  }, [navigate]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Header
        activePage="admin"
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={(e) => {
          e.preventDefault();
          navigate(searchQuery.trim() ? `/search?q=${encodeURIComponent(searchQuery.trim())}` : "/search");
        }}
        onPostAdClick={() => navigate("/post-ad")}
      />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="flex items-center gap-2 text-3xl font-bold text-slate-900"><ShieldCheck className="text-brand-600" /> Admin panel</h1>
        {allowed === false ? (
          <p className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-slate-600">This page is only for marketplace admins.</p>
        ) : allowed === null ? (
          <div className="mt-6 h-32 animate-pulse rounded-2xl bg-white" />
        ) : (
          <>
            <div className="mb-6 mt-6 flex gap-2 overflow-x-auto border-b border-slate-200" role="tablist">
              {TABS.map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold capitalize ${tab === t ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            {tab === "overview" && <Overview />}
            {tab === "listings" && <Listings />}
            {tab === "users" && <Users />}
            {tab === "orders" && <Orders />}
          </>
        )}
      </div>
    </div>
  );
}
