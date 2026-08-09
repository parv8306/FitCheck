import { useEffect, useState } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { Layout } from "../components/Layout";
import { ProductCard } from "../components/ProductCard";
import { cn } from "../lib/utils";

const VALID_GENDERS = new Set(["men", "women"]);
const PAGE_SIZE = 48;

export default function ShopPage() {
  const { gender: genderParam, category: categoryParam } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const genderFromPath = VALID_GENDERS.has(genderParam) ? genderParam : null;
  const category = categoryParam || null;
  const searchQuery = (searchParams.get("q") || "").trim();
  const genderFromQuery = searchParams.get("gender");
  const searchGender = VALID_GENDERS.has(genderFromQuery) ? genderFromQuery : null;

  const isSearch = Boolean(searchQuery);
  const gender = isSearch ? searchGender : genderFromPath;

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Legacy links like /shop?category=tops → /shop/men/tops (or women if specified)
  const legacyCategory = searchParams.get("category");
  const legacyGender = searchParams.get("gender");
  if (
    legacyCategory &&
    !categoryParam &&
    !searchQuery &&
    VALID_GENDERS.has(legacyGender || "men")
  ) {
    return (
      <Navigate
        to={`/shop/${legacyGender || "men"}/${legacyCategory}`}
        replace
      />
    );
  }

  useEffect(() => {
    api.categories(gender || undefined)
      .then((d) => setCategories(d.categories || []))
      .catch(() => setCategories([]));
  }, [gender]);

  useEffect(() => {
    setPage(1);
    setProducts([]);
    setPagination(null);
  }, [gender, category, searchQuery]);

  useEffect(() => {
    const isFirstPage = page === 1;
    if (isFirstPage) setLoading(true);
    else setLoadingMore(true);

    const params = { page, limit: PAGE_SIZE };
    if (gender) params.gender = gender;
    if (category) params.category = category;
    if (searchQuery) params.q = searchQuery;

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
  }, [gender, category, searchQuery, page]);

  function setSearchGender(next) {
    const params = new URLSearchParams();
    params.set("q", searchQuery);
    if (next) params.set("gender", next);
    setSearchParams(params);
  }

  if (genderParam && !VALID_GENDERS.has(genderParam)) {
    return <Navigate to="/shop" replace />;
  }

  const pageTitle = isSearch ? "Search" : gender ? gender : "All styles";
  const activeCategory = categories.find(
    (c) => gender && c.gender === gender && c.slug === category
  );

  return (
    <Layout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted sm:text-[11px]">
          {isSearch ? "Results" : "Collection"}
        </p>
        <h1 className="mt-1 font-display text-4xl font-extrabold capitalize tracking-tight text-ink sm:text-6xl">
          {pageTitle}
          {activeCategory && !isSearch ? (
            <span className="text-muted"> · {activeCategory.name}</span>
          ) : null}
        </h1>

        {isSearch && (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-line bg-gradient-to-br from-stone/90 via-paper to-accent-soft/25 p-5 shadow-sm shadow-black/[0.03] ring-1 ring-black/[0.03] sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted">
                Results for
              </p>
              <p className="mt-2 font-display text-[clamp(1.75rem,5vw,2.5rem)] font-extrabold leading-tight tracking-tight text-ink">
                <span className="text-accent">&ldquo;</span>
                {searchQuery}
                <span className="text-accent">&rdquo;</span>
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <p className="text-sm font-medium leading-relaxed text-muted">
                  {loading
                    ? "Searching catalog…"
                    : products.length === 0
                      ? "No exact matches yet"
                      : `${pagination?.total ?? products.length} style${
                          (pagination?.total ?? products.length) === 1 ? "" : "s"
                        } in name or category`}
                  {gender ? (
                    <span className="font-semibold text-ink">
                      {" "}
                      · {gender === "men" ? "Men" : "Women"}
                    </span>
                  ) : null}
                </p>
                <Link
                  to="/shop"
                  className="rounded-full bg-paper px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink ring-1 ring-line transition hover:bg-stone hover:ring-accent/30"
                >
                  Clear search
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: "", label: "All" },
                { id: "men", label: "Men" },
                { id: "women", label: "Women" },
              ].map((g) => (
                <button
                  key={g.id || "all"}
                  type="button"
                  onClick={() => setSearchGender(g.id)}
                  className={cn(
                    "rounded-full border px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider transition",
                    (searchGender || "") === g.id
                      ? "border-deep bg-deep text-paper"
                      : "border-line text-muted hover:border-ink hover:text-ink"
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {!gender && !isSearch && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/shop/men"
              className="rounded-full border border-line px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-muted transition hover:border-ink hover:text-ink"
            >
              Men
            </Link>
            <Link
              to="/shop/women"
              className="rounded-full border border-line px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-muted transition hover:border-ink hover:text-ink"
            >
              Women
            </Link>
          </div>
        )}

        {!isSearch && (
          <div className="mt-5 flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
            <Link
              to={gender ? `/shop/${gender}` : "/shop"}
              className={cn(
                "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider sm:text-xs",
                !category ? "border-deep bg-deep text-paper" : "border-line text-muted hover:border-ink"
              )}
            >
              All
            </Link>
            {categories.map((c) => {
              const active = gender === c.gender && category === c.slug;
              return (
                <Link
                  key={`${c.gender}-${c.id}`}
                  to={`/shop/${c.gender}/${c.slug}`}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider sm:text-xs",
                    active ? "border-deep bg-deep text-paper" : "border-line text-muted hover:border-ink"
                  )}
                >
                  {!gender && c.gender ? (
                    <span>{c.gender === "men" ? "Men" : "Women"} · {c.name}</span>
                  ) : (
                    c.name
                  )}
                  {c._count?.products != null ? (
                    <span className="ml-1 opacity-70">({c._count.products})</span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        )}

        {loading ? (
          <p className="mt-12 font-medium text-muted">Searching…</p>
        ) : products.length === 0 ? (
          <p className="mt-12 text-base font-medium leading-relaxed text-muted">
            {isSearch
              ? `No products found for “${searchQuery}”. Try another term or switch Men / Women.`
              : "No products in this category yet."}
          </p>
        ) : (
          <>
            {!isSearch && (
              <p className="mt-6 text-xs text-muted">
                {pagination?.total ?? products.length} style
                {(pagination?.total ?? products.length) === 1 ? "" : "s"}
                {activeCategory
                  ? ` · ${activeCategory.gender} ${activeCategory.name}`
                  : category
                    ? ` in ${category}`
                    : gender
                      ? ""
                      : " · men & women"}
              </p>
            )}
            <div
              className={
                isSearch
                  ? "mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4"
                  : "mt-4 grid grid-cols-2 gap-x-2.5 gap-y-7 sm:mt-6 sm:gap-x-3 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4"
              }
            >
              {products.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  searchQuery={isSearch ? searchQuery : undefined}
                />
              ))}
            </div>
            {pagination?.hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-full border border-deep bg-deep px-8 py-3 text-[10px] font-bold uppercase tracking-wider text-paper transition hover:bg-ink disabled:opacity-60"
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
