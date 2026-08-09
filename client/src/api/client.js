const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:5001/api";

function authHeaders() {
  const token = localStorage.getItem("fc_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, options = {}) {
  const url = `${API}${path}`;
  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    const hint =
      API.includes("127.0.0.1") || API.includes("localhost")
        ? "Site is calling a local API. Set VITE_API_URL on Vercel to your Render URL (/api) and redeploy."
        : `Could not reach API at ${API}`;
    throw new Error(err?.message === "Failed to fetch" ? hint : err.message);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || "Request failed");
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function cleanParams(params) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v != null && v !== "" && v !== "undefined"
    )
  );
}

export const api = {
  register: (body) => request("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body) => request("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  googleAuth: (credential) =>
    request("/auth/google", { method: "POST", body: JSON.stringify({ credential }) }),
  me: () => request("/auth/me"),
  getProfile: () => request("/profile"),
  saveProfile: (body) => request("/profile", { method: "PUT", body: JSON.stringify(body) }),
  categories: (gender) =>
    request(`/categories${gender ? `?gender=${gender}` : ""}`),
  products: (params = {}) => {
    const q = new URLSearchParams(cleanParams(params)).toString();
    return request(`/products${q ? `?${q}` : ""}`);
  },
  ragSearch: (params = {}) => {
    const q = new URLSearchParams(cleanParams(params)).toString();
    return request(`/rag/search${q ? `?${q}` : ""}`);
  },
  ragAsk: (body) =>
    request("/rag/ask", { method: "POST", body: JSON.stringify(body) }),
  ragStatus: () => request("/rag/status"),
  product: (slug) => request(`/products/${slug}`),
  fitScore: (productId) => request(`/fit-score?productId=${productId}`),
  fitLink: (url) =>
    request("/fit-link", { method: "POST", body: JSON.stringify({ url }) }),
  wishlist: () => request("/wishlist"),
  addWishlist: (productId) =>
    request(`/wishlist/${productId}`, { method: "POST" }),
  removeWishlist: (productId) =>
    request(`/wishlist/${productId}`, { method: "DELETE" }),
  placeOrder: (items) =>
    request("/orders", { method: "POST", body: JSON.stringify({ items }) }),
  myOrders: () => request("/orders/mine"),
  adminUsers: () => request("/admin/users"),
  adminUpdateUser: (id, body) =>
    request(`/admin/users/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  adminOrders: () => request("/admin/orders"),
  adminUpdateOrder: (id, body) =>
    request(`/admin/orders/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  adminProducts: () => request("/admin/products"),
  adminCategories: () => request("/admin/categories"),
  adminCharts: () => request("/admin/size-charts"),
  adminBrands: () => request("/admin/brands"),
  adminCreateProduct: (body) =>
    request("/admin/products", { method: "POST", body: JSON.stringify(body) }),
  adminUpdateProduct: (id, body) =>
    request(`/admin/products/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  adminDeleteProduct: (id) =>
    request(`/admin/products/${id}`, { method: "DELETE" }),
  adminUpdateChart: (body) =>
    request("/admin/size-charts", { method: "PUT", body: JSON.stringify(body) }),
};
