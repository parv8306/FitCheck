import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Package,
  ShoppingBag,
  Users,
  Ruler,
  Save,
  Search,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Layout } from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { api } from "../api/client";
import { cn, displayBrandName, formatINR } from "../lib/utils";
import { cmToInches, inchesToCm } from "../lib/units";

const TABS = [
  { id: "products", label: "Products", icon: Package },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "users", label: "Users", icon: Users },
  { id: "charts", label: "Size charts", icon: Ruler },
];

const GARMENT_CATEGORIES = ["TOP", "BOTTOM", "DRESS", "OUTERWEAR", "FOOTWEAR"];

function parseJsonList(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function csvToList(text) {
  return String(text || "")
    .split(/[,|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function Field({ label, children, hint }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">{label}</span>
      {children}
      {hint && <p className="text-[11px] text-muted">{hint}</p>}
    </label>
  );
}

function inputClass() {
  return "w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20";
}

function Toast({ message, type, onClose }) {
  if (!message) return null;
  return (
    <div
      className={cn(
        "fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg",
        type === "error" ? "bg-vibrant text-paper" : "bg-deep text-paper"
      )}
    >
      {type === "error" ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4 text-accent" />}
      {message}
      <button type="button" onClick={onClose} className="ml-2 opacity-70 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function AdminPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [tab, setTab] = useState("products");
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [charts, setCharts] = useState([]);
  const [users, setUsers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [productQuery, setProductQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [selectedChartId, setSelectedChartId] = useState(null);
  const [toast, setToast] = useState({ message: "", type: "ok" });

  const showToast = (message, type = "ok") => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: "", type: "ok" }), 3500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [o, p, c, u, b, cats] = await Promise.all([
        api.adminOrders(),
        api.adminProducts(),
        api.adminCharts(),
        api.adminUsers(),
        api.adminBrands(),
        api.adminCategories(),
      ]);
      setOrders(o.orders || []);
      setProducts(p.products || []);
      setCharts(c.charts || []);
      setUsers(u.users || []);
      setBrands(b.brands || []);
      setCategories(cats.categories || []);
    } catch (e) {
      showToast(e.message || "Failed to load admin data", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      nav("/login");
      return;
    }
    if (user.role !== "admin") {
      nav("/");
      return;
    }
    loadAll();
  }, [user, nav, loadAll]);

  const stats = useMemo(
    () => ({
      products: products.length,
      activeProducts: products.filter((p) => p.active).length,
      orders: orders.length,
      users: users.length,
      charts: charts.length,
    }),
    [products, orders, users, charts]
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.slug?.toLowerCase().includes(q) ||
        p.brand?.name?.toLowerCase().includes(q)
    );
  }, [products, productQuery]);

  const selectedProduct = products.find((p) => p.id === selectedProductId);
  const selectedChart = charts.find((c) => c.id === selectedChartId);

  if (!user || user.role !== "admin") return null;

  return (
    <Layout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-accent">Dashboard</p>
            <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
              Admin
            </h1>
            <p className="mt-2 text-sm text-muted">Manage products, orders, users, and size charts.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Products", value: stats.activeProducts },
              { label: "Orders", value: stats.orders },
              { label: "Users", value: stats.users },
              { label: "Charts", value: stats.charts },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-line bg-paper px-4 py-3 shadow-sm shadow-black/[0.02]"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">{s.label}</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-ink">{s.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] transition",
                  tab === t.id
                    ? "bg-deep text-paper shadow-md shadow-deep/20"
                    : "bg-paper text-muted ring-1 ring-line hover:text-ink"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <p className="mt-12 text-muted">Loading admin data…</p>
        ) : (
          <div className="mt-8">
            {tab === "products" && (
              <ProductsPanel
                products={filteredProducts}
                productQuery={productQuery}
                onQueryChange={setProductQuery}
                brands={brands}
                categories={categories}
                selectedProduct={selectedProduct}
                onSelect={setSelectedProductId}
                onClose={() => setSelectedProductId(null)}
                onSaved={(updated) => {
                  setProducts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
                  showToast("Product saved");
                }}
                onHide={async (id) => {
                  await api.adminDeleteProduct(id);
                  setProducts((prev) =>
                    prev.map((p) => (p.id === id ? { ...p, active: false } : p))
                  );
                  setSelectedProductId(null);
                  showToast("Product hidden from shop");
                }}
                showToast={showToast}
              />
            )}

            {tab === "orders" && (
              <OrdersPanel
                orders={orders}
                onUpdateStatus={async (id, status) => {
                  const { order } = await api.adminUpdateOrder(id, { status });
                  setOrders((prev) => prev.map((o) => (o.id === id ? order : o)));
                  showToast("Order updated");
                }}
              />
            )}

            {tab === "users" && (
              <UsersPanel
                users={users}
                onUpdateRole={async (id, role) => {
                  const { user: updated } = await api.adminUpdateUser(id, { role });
                  setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...updated } : u)));
                  showToast("User updated");
                }}
              />
            )}

            {tab === "charts" && (
              <ChartsPanel
                charts={charts}
                brands={brands}
                selectedChart={selectedChart}
                onSelect={setSelectedChartId}
                onClose={() => setSelectedChartId(null)}
                onSaved={(chart) => {
                  setCharts((prev) => {
                    const idx = prev.findIndex((c) => c.id === chart.id);
                    if (idx === -1) return [...prev, chart];
                    const next = [...prev];
                    next[idx] = chart;
                    return next;
                  });
                  showToast("Size chart saved");
                }}
                showToast={showToast}
              />
            )}
          </div>
        )}
      </div>
      <Toast message={toast.message} type={toast.type} onClose={() => setToast({ message: "", type: "ok" })} />
    </Layout>
  );
}

function ProductsPanel({
  products,
  productQuery,
  onQueryChange,
  brands,
  categories,
  selectedProduct,
  onSelect,
  onClose,
  onSaved,
  onHide,
  showToast,
}) {
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (!selectedProduct) {
      setForm(null);
      return;
    }
    setForm({
      name: selectedProduct.name || "",
      slug: selectedProduct.slug || "",
      price: String(selectedProduct.price ?? ""),
      compareAt: selectedProduct.compareAt != null ? String(selectedProduct.compareAt) : "",
      badge: selectedProduct.badge || "",
      overview: selectedProduct.overview || "",
      description: selectedProduct.description || "",
      imageUrl: selectedProduct.imageUrl || "",
      fabric: selectedProduct.fabric || "",
      gender: selectedProduct.gender || "men",
      garmentCategory: selectedProduct.garmentCategory || "TOP",
      brandId: selectedProduct.brandId || "",
      categoryId: selectedProduct.categoryId || "",
      active: selectedProduct.active ?? true,
      sizes: parseJsonList(selectedProduct.sizesJson).join(", "),
      images: parseJsonList(selectedProduct.imagesJson).join(", "),
    });
  }, [selectedProduct]);

  async function save() {
    if (!selectedProduct || !form) return;
    setBusy(true);
    try {
      const body = {
        name: form.name.trim(),
        slug: form.slug.trim(),
        price: Number(form.price),
        compareAt: form.compareAt ? Number(form.compareAt) : null,
        badge: form.badge.trim() || null,
        overview: form.overview.trim() || null,
        description: form.description.trim() || null,
        imageUrl: form.imageUrl.trim(),
        fabric: form.fabric.trim() || null,
        gender: form.gender,
        garmentCategory: form.garmentCategory,
        brandId: form.brandId,
        categoryId: form.categoryId,
        active: form.active,
        sizesJson: csvToList(form.sizes),
        imagesJson: csvToList(form.images),
      };
      const { product } = await api.adminUpdateProduct(selectedProduct.id, body);
      onSaved(product);
    } catch (e) {
      showToast(e.message || "Save failed", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="rounded-[1.5rem] border border-line bg-paper shadow-sm shadow-black/[0.02]">
        <div className="border-b border-line p-4 sm:p-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={productQuery}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search products…"
              className={cn(inputClass(), "pl-10")}
            />
          </div>
        </div>
        <div className="max-h-[70vh] divide-y divide-line overflow-y-auto">
          {products.length === 0 ? (
            <p className="p-6 text-sm text-muted">No products found.</p>
          ) : (
            products.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelect(p.id)}
                className={cn(
                  "flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-stone/60 sm:px-5",
                  selectedProduct?.id === p.id && "bg-accent-soft/50"
                )}
              >
                <img
                  src={p.imageUrl}
                  alt=""
                  className="h-12 w-10 shrink-0 rounded-lg object-cover ring-1 ring-line"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{p.name}</p>
                  <p className="truncate text-xs text-muted">
                    {displayBrandName(p.brand?.name)} · {p.gender} · {p.garmentCategory}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold tabular-nums text-ink">{formatINR(p.price)}</p>
                  {!p.active && (
                    <span className="text-[10px] font-bold uppercase text-vibrant">Hidden</span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="rounded-[1.5rem] border border-line bg-paper p-5 shadow-sm shadow-black/[0.02] sm:p-6">
        {!selectedProduct || !form ? (
          <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center text-muted">
            <Package className="h-8 w-8 text-line" />
            <p className="mt-3 text-sm font-medium">Select a product to edit</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-accent">Edit product</p>
                <p className="mt-1 font-display text-lg font-extrabold text-ink line-clamp-2">{form.name}</p>
              </div>
              <button type="button" onClick={onClose} className="rounded-full p-2 text-muted hover:bg-stone">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <input className={inputClass()} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Slug">
                <input className={inputClass()} value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
              </Field>
              <Field label="Price (₹)">
                <input type="number" className={inputClass()} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </Field>
              <Field label="Compare at (₹)">
                <input type="number" className={inputClass()} value={form.compareAt} onChange={(e) => setForm({ ...form, compareAt: e.target.value })} />
              </Field>
              <Field label="Badge">
                <input className={inputClass()} value={form.badge} onChange={(e) => setForm({ ...form, badge: e.target.value })} placeholder="NEW DROP" />
              </Field>
              <Field label="Gender">
                <select className={inputClass()} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="men">Men</option>
                  <option value="women">Women</option>
                </select>
              </Field>
              <Field label="Category type">
                <select className={inputClass()} value={form.garmentCategory} onChange={(e) => setForm({ ...form, garmentCategory: e.target.value })}>
                  {GARMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Brand">
                <select className={inputClass()} value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })}>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>{displayBrandName(b.name)}</option>
                  ))}
                </select>
              </Field>
              <Field label="Shop category">
                <select className={inputClass()} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.gender} · {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Fabric">
                <input className={inputClass()} value={form.fabric} onChange={(e) => setForm({ ...form, fabric: e.target.value })} />
              </Field>
            </div>

            <Field label="Main image URL">
              <input className={inputClass()} value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} />
            </Field>
            <Field label="Gallery URLs" hint="Comma-separated image URLs">
              <textarea rows={2} className={inputClass()} value={form.images} onChange={(e) => setForm({ ...form, images: e.target.value })} />
            </Field>
            <Field label="Sizes" hint="Comma-separated: S, M, L or 28, 30, 32">
              <input className={inputClass()} value={form.sizes} onChange={(e) => setForm({ ...form, sizes: e.target.value })} />
            </Field>
            <Field label="Overview">
              <textarea rows={2} className={inputClass()} value={form.overview} onChange={(e) => setForm({ ...form, overview: e.target.value })} />
            </Field>
            <Field label="Description">
              <textarea rows={4} className={inputClass()} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="h-4 w-4 rounded border-line accent-accent"
              />
              <span className="font-medium text-ink">Visible in shop</span>
            </label>

            <div className="flex flex-wrap gap-2 pt-2">
              <button type="button" disabled={busy} onClick={save} className="btn-primary inline-flex items-center gap-2 disabled:opacity-50">
                <Save className="h-4 w-4" />
                {busy ? "Saving…" : "Save changes"}
              </button>
              {selectedProduct.active && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onHide(selectedProduct.id)}
                  className="btn-ghost"
                >
                  Hide from shop
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function OrdersPanel({ orders, onUpdateStatus }) {
  return (
    <div className="space-y-3">
      {orders.length === 0 ? (
        <p className="text-sm text-muted">No orders yet.</p>
      ) : (
        orders.map((o) => (
          <div
            key={o.id}
            className="rounded-2xl border border-line bg-paper p-4 shadow-sm shadow-black/[0.02] sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-ink">{o.user?.name || o.user?.email}</p>
                <p className="text-xs text-muted">{new Date(o.createdAt).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-display text-lg font-extrabold tabular-nums text-ink">{formatINR(o.total)}</p>
                <select
                  value={o.status}
                  onChange={(e) => onUpdateStatus(o.id, e.target.value)}
                  className="rounded-full border border-line bg-stone px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-ink outline-none focus:border-accent"
                >
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                </select>
              </div>
            </div>
            <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm text-muted">
              {o.items?.map((item) => (
                <li key={item.id}>
                  {item.name} · size {item.size} · qty {item.qty} · {formatINR(item.price)}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}

function UsersPanel({ users, onUpdateRole }) {
  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-line bg-paper shadow-sm shadow-black/[0.02]">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-stone/60 text-[10px] font-bold uppercase tracking-wider text-muted">
          <tr>
            <th className="px-4 py-3 sm:px-5">User</th>
            <th className="px-4 py-3 sm:px-5">Email</th>
            <th className="px-4 py-3 sm:px-5">Profile</th>
            <th className="px-4 py-3 sm:px-5">Role</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {users.map((u) => (
            <tr key={u.id} className="hover:bg-stone/40">
              <td className="px-4 py-3 font-medium text-ink sm:px-5">{u.name}</td>
              <td className="px-4 py-3 text-muted sm:px-5">{u.email}</td>
              <td className="px-4 py-3 text-muted sm:px-5">{u.bodyProfile ? "Yes" : "—"}</td>
              <td className="px-4 py-3 sm:px-5">
                <select
                  value={u.role}
                  onChange={(e) => onUpdateRole(u.id, e.target.value)}
                  className="rounded-lg border border-line bg-paper px-2 py-1.5 text-xs font-semibold uppercase tracking-wide outline-none focus:border-accent"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartsPanel({ charts, brands, selectedChart, onSelect, onClose, onSaved, showToast }) {
  const [busy, setBusy] = useState(false);
  const [entries, setEntries] = useState([]);
  const [meta, setMeta] = useState({ brandId: "", category: "TOP", name: "" });

  useEffect(() => {
    if (!selectedChart) {
      setEntries([]);
      return;
    }
    setMeta({
      brandId: selectedChart.brandId,
      category: selectedChart.category,
      name: selectedChart.name || "",
    });
    setEntries(
      selectedChart.entries.map((e) => ({
        label: e.label,
        chestMin: e.chestMin != null ? cmToInches(e.chestMin) : "",
        chestMax: e.chestMax != null ? cmToInches(e.chestMax) : "",
        waistMin: e.waistMin != null ? cmToInches(e.waistMin) : "",
        waistMax: e.waistMax != null ? cmToInches(e.waistMax) : "",
        hipMin: e.hipMin != null ? cmToInches(e.hipMin) : "",
        hipMax: e.hipMax != null ? cmToInches(e.hipMax) : "",
        shoulderMin: e.shoulderMin != null ? cmToInches(e.shoulderMin) : "",
        shoulderMax: e.shoulderMax != null ? cmToInches(e.shoulderMax) : "",
        sortOrder: e.sortOrder ?? 0,
      }))
    );
  }, [selectedChart]);

  function updateEntry(i, key, val) {
    setEntries((prev) => prev.map((e, idx) => (idx === i ? { ...e, [key]: val } : e)));
  }

  function addEntry() {
    setEntries((prev) => [
      ...prev,
      { label: "", chestMin: "", chestMax: "", waistMin: "", waistMax: "", hipMin: "", hipMax: "", shoulderMin: "", shoulderMax: "", sortOrder: prev.length },
    ]);
  }

  async function save() {
    if (!meta.brandId || !meta.category) return;
    setBusy(true);
    try {
      const payload = {
        brandId: meta.brandId,
        category: meta.category,
        name: meta.name || "Default",
        entries: entries.map((e, i) => ({
          label: e.label,
          chestMin: e.chestMin === "" ? null : inchesToCm(Number(e.chestMin)),
          chestMax: e.chestMax === "" ? null : inchesToCm(Number(e.chestMax)),
          waistMin: e.waistMin === "" ? null : inchesToCm(Number(e.waistMin)),
          waistMax: e.waistMax === "" ? null : inchesToCm(Number(e.waistMax)),
          hipMin: e.hipMin === "" ? null : inchesToCm(Number(e.hipMin)),
          hipMax: e.hipMax === "" ? null : inchesToCm(Number(e.hipMax)),
          shoulderMin: e.shoulderMin === "" ? null : inchesToCm(Number(e.shoulderMin)),
          shoulderMax: e.shoulderMax === "" ? null : inchesToCm(Number(e.shoulderMax)),
          sortOrder: i,
        })),
      };
      const { chart } = await api.adminUpdateChart(payload);
      onSaved(chart);
    } catch (e) {
      showToast(e.message || "Save failed", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <div className="rounded-[1.5rem] border border-line bg-paper shadow-sm shadow-black/[0.02]">
        <div className="border-b border-line px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-muted sm:px-5">
          Charts
        </div>
        <div className="max-h-[70vh] divide-y divide-line overflow-y-auto">
          {charts.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(c.id)}
              className={cn(
                "w-full px-4 py-3 text-left transition hover:bg-stone/60 sm:px-5",
                selectedChart?.id === c.id && "bg-accent-soft/50"
              )}
            >
              <p className="text-sm font-semibold text-ink">{displayBrandName(c.brand?.name)}</p>
              <p className="text-xs text-muted">{c.category} · {c.entries?.length} sizes</p>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-[1.5rem] border border-line bg-paper p-5 shadow-sm shadow-black/[0.02] sm:p-6">
        {!selectedChart ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center text-center text-muted">
            <Ruler className="h-8 w-8 text-line" />
            <p className="mt-3 text-sm font-medium">Select a chart to edit measurements</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-display text-xl font-extrabold text-ink">Edit size chart</p>
              <button type="button" onClick={onClose} className="rounded-full p-2 text-muted hover:bg-stone">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Brand">
                <select className={inputClass()} value={meta.brandId} onChange={(e) => setMeta({ ...meta, brandId: e.target.value })}>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>{displayBrandName(b.name)}</option>
                  ))}
                </select>
              </Field>
              <Field label="Garment">
                <select className={inputClass()} value={meta.category} onChange={(e) => setMeta({ ...meta, category: e.target.value })}>
                  {GARMENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Chart name">
                <input className={inputClass()} value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} />
              </Field>
            </div>

            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[640px] text-xs">
                <thead className="bg-stone/60 text-[10px] font-bold uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-2 py-2">Size</th>
                    <th className="px-2 py-2">Chest (in)</th>
                    <th className="px-2 py-2">Waist (in)</th>
                    <th className="px-2 py-2">Hip (in)</th>
                    <th className="px-2 py-2">Shoulder (in)</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e, i) => (
                    <tr key={i} className="border-t border-line">
                      <td className="p-1">
                        <input className="w-full rounded border border-line px-2 py-1" value={e.label} onChange={(ev) => updateEntry(i, "label", ev.target.value)} />
                      </td>
                      <td className="p-1">
                        <div className="flex gap-1">
                          <input className="w-full rounded border border-line px-2 py-1" value={e.chestMin} onChange={(ev) => updateEntry(i, "chestMin", ev.target.value)} placeholder="min" />
                          <input className="w-full rounded border border-line px-2 py-1" value={e.chestMax} onChange={(ev) => updateEntry(i, "chestMax", ev.target.value)} placeholder="max" />
                        </div>
                      </td>
                      <td className="p-1">
                        <div className="flex gap-1">
                          <input className="w-full rounded border border-line px-2 py-1" value={e.waistMin} onChange={(ev) => updateEntry(i, "waistMin", ev.target.value)} placeholder="min" />
                          <input className="w-full rounded border border-line px-2 py-1" value={e.waistMax} onChange={(ev) => updateEntry(i, "waistMax", ev.target.value)} placeholder="max" />
                        </div>
                      </td>
                      <td className="p-1">
                        <div className="flex gap-1">
                          <input className="w-full rounded border border-line px-2 py-1" value={e.hipMin} onChange={(ev) => updateEntry(i, "hipMin", ev.target.value)} placeholder="min" />
                          <input className="w-full rounded border border-line px-2 py-1" value={e.hipMax} onChange={(ev) => updateEntry(i, "hipMax", ev.target.value)} placeholder="max" />
                        </div>
                      </td>
                      <td className="p-1">
                        <div className="flex gap-1">
                          <input className="w-full rounded border border-line px-2 py-1" value={e.shoulderMin} onChange={(ev) => updateEntry(i, "shoulderMin", ev.target.value)} placeholder="min" />
                          <input className="w-full rounded border border-line px-2 py-1" value={e.shoulderMax} onChange={(ev) => updateEntry(i, "shoulderMax", ev.target.value)} placeholder="max" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={addEntry} className="btn-ghost">Add size row</button>
              <button type="button" disabled={busy} onClick={save} className="btn-primary inline-flex items-center gap-2 disabled:opacity-50">
                <Save className="h-4 w-4" />
                {busy ? "Saving…" : "Save chart"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
