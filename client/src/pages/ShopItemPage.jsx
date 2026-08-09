import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { Layout } from "../components/Layout";
import { FitReport } from "../components/FitReport";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { formatINR, cn, displayBrandName, sanitizeProductCopy, filterSizeLabelsForCategory } from "../lib/utils";

/**
 * Adapted from files.zip product-page.tsx —
 * product detail + fit report via GET /api/fit-score.
 * Route: /shop/item/:productId
 */
export default function ShopItemPage() {
  const { productId } = useParams();
  const { user, hasProfile } = useAuth();
  const { addItem, maxItemQty } = useCart();
  const [product, setProduct] = useState(null);
  const [fit, setFit] = useState(null);
  const [size, setSize] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const [limitMsg, setLimitMsg] = useState("");

  useEffect(() => {
    setError("");
    setProduct(null);
    // Load by id via products list filter — API is slug-based; fetch all then find
    api
      .products({ take: 100 })
      .then((d) => {
        const p = (d.products || []).find((x) => x.id === productId);
        if (!p) throw new Error("Product not found");
        return p;
      })
      .then(async (p) => {
        // Get full product if slug available
        const full = await api.product(p.slug);
        setProduct(full.product);
      })
      .catch((e) => setError(e.message));
  }, [productId]);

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

  if (error) {
    return (
      <Layout>
        <p className="p-10 text-vibrant">{error}</p>
        <Link to="/shop" className="px-10 text-accent">
          ← Back to shop
        </Link>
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

  const sizes = filterSizeLabelsForCategory(
    fit?.allSizes?.map((s) => s.sizeLabel) ||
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
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        <Link to="/shop" className="text-sm text-muted hover:text-accent">
          ← Shop
        </Link>

        <div>
          <div className="text-sm text-muted">{displayBrandName(product.brand?.name)}</div>
          <h1 className="font-display text-3xl text-ink">{product.name}</h1>
          {product.description && (
            <p className="mt-1 text-muted">{sanitizeProductCopy(product.description)}</p>
          )}
          {product.price != null && (
            <div className="mt-2 text-lg font-medium text-ink">
              {formatINR(product.price)}
            </div>
          )}
        </div>

        <div className="aspect-[4/5] overflow-hidden rounded-xl bg-stone">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="block h-full w-full max-w-full object-cover"
            loading="lazy"
            decoding="async"
          />
        </div>

        {!user || !hasProfile ? (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
            Complete your body measurements in onboarding to see your fit score for this item.{" "}
            <Link to={user ? "/onboarding" : "/login"} className="underline">
              {user ? "Fit profile" : "Sign in"}
            </Link>
          </div>
        ) : !fit?.recommended ? (
          <div className="rounded-xl border border-line p-4 text-sm text-muted">
            This brand doesn&apos;t have a size chart on file yet.
          </div>
        ) : (
          <FitReport
            productName={product.name}
            brandName={fit.product?.brand || product.brand?.name}
            recommended={fit.recommended}
            allSizes={fit.allSizes}
            selectedSize={size}
            onSelectSize={setSize}
            garmentCategory={product.garmentCategory}
          />
        )}

        <div>
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
            Select size
          </p>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSize(s)}
                className={cn(
                  "min-w-[3rem] border px-3 py-3 text-sm font-semibold",
                  size === s
                    ? "border-accent bg-accent text-black"
                    : "border-line bg-stone text-ink hover:border-accent/60"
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
            "w-full py-4 text-[11px] font-semibold uppercase tracking-[0.18em]",
            size
              ? "bg-white text-black hover:bg-accent"
              : "cursor-not-allowed bg-stone text-muted"
          )}
        >
          {added ? "Added to bag" : "Add to bag"}
        </button>
        {limitMsg && <p className="text-sm text-vibrant">{limitMsg}</p>}
        <p className="text-[11px] text-muted">Up to {maxItemQty} per size.</p>
      </div>
    </Layout>
  );
}
