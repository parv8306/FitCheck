import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { Layout } from "../components/Layout";
import { FitReport } from "../components/FitReport";
import { FitAssistant } from "../components/FitAssistant";
import { ProductImageGallery } from "../components/ProductImageGallery";
import { ProductDetailsPanel, ProductInfoHeader } from "../components/ProductInfo";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { cn, filterSizeLabelsForCategory } from "../lib/utils";

function parseSizes(product) {
  if (Array.isArray(product.sizes) && product.sizes.length) return product.sizes;
  if (product.sizesJson) {
    try {
      const parsed = JSON.parse(product.sizesJson);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch {
      /* ignore */
    }
  }
  return null;
}

function parseImages(product) {
  if (Array.isArray(product.images) && product.images.length) return product.images;
  if (product.imagesJson) {
    try {
      const parsed = JSON.parse(product.imagesJson);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch {
      /* ignore */
    }
  }
  return product.imageUrl ? [product.imageUrl] : [];
}

export default function ProductPage() {
  const { slug } = useParams();
  const { user, hasProfile } = useAuth();
  const { addItem, maxItemQty } = useCart();
  const [product, setProduct] = useState(null);
  const [fit, setFit] = useState(null);
  const [size, setSize] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const [limitMsg, setLimitMsg] = useState("");

  useEffect(() => {
    api
      .product(slug)
      .then((d) => {
        setProduct(d.product);
      })
      .catch((e) => setError(e.message));
  }, [slug]);

  useEffect(() => {
    if (!product || !user || !hasProfile) {
      setFit(null);
      return;
    }
    api
      .fitScore(product.id)
      .then((d) => {
        setFit(d);
        if (d.recommended?.sizeLabel) setSize(d.recommended.sizeLabel);
      })
      .catch(() => setFit(null));
  }, [product, user, hasProfile]);

  const images = useMemo(() => (product ? parseImages(product) : []), [product]);
  const catalogSizes = useMemo(() => (product ? parseSizes(product) : null), [product]);

  if (error) {
    return (
      <Layout>
        <p className="p-10 text-vibrant">{error}</p>
      </Layout>
    );
  }
  if (!product) {
    return (
      <Layout>
        <p className="p-10 text-muted">Loading…</p>
      </Layout>
    );
  }

  const sizePool =
    catalogSizes && fit?.allSizes?.length
      ? [...new Set([...catalogSizes, ...fit.allSizes.map((s) => s.sizeLabel)])]
      : fit?.allSizes?.length
        ? fit.allSizes.map((s) => s.sizeLabel)
        : catalogSizes;

  const sizes = filterSizeLabelsForCategory(
    sizePool ||
      (product.garmentCategory === "BOTTOM"
        ? ["28", "30", "32", "34"]
        : ["S", "M", "L", "XL"]),
    product.garmentCategory
  );

  function handleAdd() {
    if (!size) return;
    const ok = addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      imageUrl: product.imageUrl,
      size,
    });
    if (ok) {
      setLimitMsg("");
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    } else {
      setAdded(false);
      setLimitMsg(`Maximum ${maxItemQty} of this item per size in your bag.`);
    }
  }

  return (
    <Layout>
      <div className="mx-auto w-full min-w-0 max-w-7xl px-4 py-10 sm:px-6">
        <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
          <Link to="/" className="rounded-full px-2.5 py-1 transition hover:bg-stone hover:text-ink">
            Home
          </Link>
          <span className="text-line">/</span>
          <Link
            to={`/shop/${product.gender}`}
            className="rounded-full px-2.5 py-1 capitalize transition hover:bg-stone hover:text-ink"
          >
            {product.gender}
          </Link>
          {product.category?.slug && (
            <>
              <span className="text-line">/</span>
              <Link
                to={`/shop/${product.gender}/${product.category.slug}`}
                className="rounded-full px-2.5 py-1 transition hover:bg-stone hover:text-ink"
              >
                {product.category.name}
              </Link>
            </>
          )}
        </nav>

        <div className="grid min-w-0 gap-8 lg:grid-cols-2 lg:items-start lg:gap-12">
          <div className="min-w-0 w-full max-w-full">
            <ProductImageGallery images={images} alt={product.name} />
          </div>

          <div className="min-w-0 space-y-6 lg:sticky lg:top-24">
            <ProductInfoHeader product={product} />
            <ProductDetailsPanel product={product} />

            <div className="space-y-6 rounded-[1.5rem] border border-line bg-paper p-5 shadow-sm shadow-black/[0.02] sm:rounded-[1.75rem] sm:p-6">
              {fit?.recommended ? (
                <FitReport
                  productName={product.name}
                  brandName={fit.product.brand || product.brand?.name}
                  recommended={fit.recommended}
                  allSizes={fit.allSizes}
                  selectedSize={size}
                  onSelectSize={setSize}
                  garmentCategory={product.garmentCategory}
                />
              ) : !user ? (
                <div className="border border-line bg-stone p-5 text-sm">
                  <p className="font-display text-3xl tracking-wide text-ink">KNOW YOUR SIZE</p>
                  <p className="mt-2 text-muted">Sign in and save a fit profile for recommendations.</p>
                  <Link to="/login" className="mt-3 inline-block text-xs font-semibold uppercase tracking-wider text-ink underline">
                    Sign in →
                  </Link>
                </div>
              ) : !hasProfile ? (
                <div className="border border-line bg-stone p-5 text-sm">
                  <p className="font-display text-3xl tracking-wide text-ink">FIT PROFILE</p>
                  <Link to="/onboarding" className="mt-3 inline-block text-xs font-semibold uppercase tracking-wider underline">
                    Create profile →
                  </Link>
                </div>
              ) : null}

              <FitAssistant productId={product.id} productName={product.name} />

              <div>
                <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
                  Select size
                </p>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSize(s)}
                      className={cn(
                        "min-w-[3rem] rounded-xl px-3.5 py-3 text-sm font-bold transition",
                        size === s
                          ? "bg-deep text-paper shadow-md shadow-deep/20 ring-2 ring-deep ring-offset-2 ring-offset-paper"
                          : "bg-stone text-ink ring-1 ring-line hover:bg-accent-soft hover:ring-accent/30"
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={!size}
                onClick={handleAdd}
                className={cn(
                  "w-full rounded-full py-4 text-[11px] font-bold uppercase tracking-[0.2em] transition",
                  size
                    ? "bg-accent text-paper shadow-lg shadow-accent/25 hover:brightness-95 active:scale-[0.98]"
                    : "cursor-not-allowed bg-stone text-muted"
                )}
              >
                {added ? "Added to bag" : "Add to bag"}
              </button>
              {limitMsg && <p className="text-center text-sm text-vibrant">{limitMsg}</p>}
              <p className="text-center text-[11px] text-muted">Up to {maxItemQty} per size.</p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
