import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { Layout } from "../components/Layout";
import { ProductCard } from "../components/ProductCard";
import { cn } from "../lib/utils";

const PAGE_SIZE = 48;

export default function ShopAllPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const q = (searchParams.get("q") || "").trim();
  const genderParam = searchParams.get("gender");
  const gender = genderParam === "men" || genderParam === "women" ? genderParam : "";
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setPage(1);
    setProducts([]);
    setPagination(null);
  }, [q, gender]);

  useEffect(() => {
    const isFirstPage = page === 1;
    if (isFirstPage) setLoading(true);
    else setLoadingMore(true);

    const params = { page, limit: PAGE_SIZE };
    if (q) params.q = q;
    if (gender) params.gender = gender;

    api
      .products(params)
      .then((d) => {
        const list = d.products || [];
        setProducts((prev) => (isFirstPage ? list : [...prev, ...list]));
        setPagination(d.pagination || null);
      })
      .catch(() => {
        if (isFirstPage) setProducts([]);
      })
      .finally(() => {
        if (isFirstPage) setLoading(false);
        else setLoadingMore(false);
      });
  }, [q, gender, page]);

  const grouped = useMemo(() => {
    if (q) return null;
    const map = new Map();
    for (const p of products) {
      const key = p.category?.name || p.garmentCategory || "Other";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [products, q]);

  function onGenderClick(next) {
    if (!q) {
      if (next === "men") return navigate("/shop/men");
      if (next === "women") return navigate("/shop/women");
      return navigate("/shop");
    }
    const nextParams = new URLSearchParams();
    nextParams.set("q", q);
    if (next) nextParams.set("gender", next);
    setSearchParams(nextParams);
  }

  const totalCount = pagination?.total ?? products.length;

  return (
    <Layout>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
          {q ? "Search" : "Full catalog"}
        </p>
        <h1 className="mt-2 font-display text-5xl tracking-wide text-ink sm:text-6xl">
          {q ? (
            <>
              Results for <span className="text-accent">“{q}”</span>
            </>
          ) : (
            "SHOP"
          )}
        </h1>
        <p className="mt-3 max-w-xl text-sm text-muted">
          {q
            ? `${totalCount} style${totalCount === 1 ? "" : "s"}${
                gender ? ` in ${gender}` : ""
              } matched`
            : "Browse by category — every item includes sizes and FitCheck size advice."}
        </p>

        <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wider">
          {[
            { id: "", label: "All" },
            { id: "men", label: "Men" },
            { id: "women", label: "Women" },
          ].map((g) => (
            <button
              key={g.id || "all"}
              type="button"
              onClick={() => onGenderClick(g.id)}
              className={cn(
                "rounded-full border px-3 py-2 transition",
                (gender || "") === g.id
                  ? "border-deep bg-deep text-paper"
                  : "border-line text-muted hover:border-ink hover:text-ink"
              )}
            >
              {g.label}
            </button>
          ))}
          {q && (
            <Link
              to="/shop"
              className="rounded-full border border-line px-3 py-2 text-muted hover:border-ink hover:text-ink"
            >
              Clear search
            </Link>
          )}
        </div>

        {loading ? (
          <p className="mt-12 text-muted">Loading catalog…</p>
        ) : products.length === 0 ? (
          <p className="mt-12 text-muted">
            {q ? "No matches — try another keyword or switch Men / Women." : "No products yet."}
          </p>
        ) : q ? (
          <>
            <div className="mt-10 grid grid-cols-2 gap-x-3 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
            {pagination?.hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-full border border-deep bg-deep px-8 py-3 text-xs font-semibold uppercase tracking-wider text-paper disabled:opacity-60"
                >
                  {loadingMore ? "Loading…" : "Load more"}
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="mt-12 space-y-16">
              {grouped.map(([catName, items]) => (
                <section key={catName} id={catName.toLowerCase().replace(/\s+/g, "-")}>
                  <div className="mb-6 flex items-end justify-between border-b border-line pb-3">
                    <h2 className="font-display text-3xl tracking-wide text-ink">{catName}</h2>
                    <span className="text-xs uppercase tracking-wider text-muted">
                      {items.length} items
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
                    {items.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
            {pagination?.hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-full border border-deep bg-deep px-8 py-3 text-xs font-semibold uppercase tracking-wider text-paper disabled:opacity-60"
                >
                  {loadingMore ? "Loading…" : "Load more"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
