import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Heart, Trash2 } from "lucide-react";
import { Layout } from "../components/Layout";
import { ProductCard } from "../components/ProductCard";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function WishlistPage() {
  const { user, loading: authLoading } = useAuth();
  const nav = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api
      .wishlist()
      .then((d) => setItems(d.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  async function remove(productId) {
    setRemoving(productId);
    try {
      await api.removeWishlist(productId);
      setItems((prev) => prev.filter((i) => i.product.id !== productId));
    } catch {
      /* ignore */
    } finally {
      setRemoving(null);
    }
  }

  if (authLoading || loading) {
    return (
      <Layout>
        <div className="mx-auto max-w-7xl px-4 py-16 text-muted">Loading wishlist…</div>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Heart className="h-7 w-7" />
          </div>
          <h1 className="mt-6 font-display text-3xl font-extrabold text-ink">Wishlist</h1>
          <p className="mt-2 text-sm text-muted">Sign in to save fits you love.</p>
          <div className="mt-8 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => nav("/login")}
              className="rounded-full bg-stone py-3 text-sm font-bold"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => nav("/register")}
              className="rounded-full bg-accent py-3 text-sm font-bold text-paper"
            >
              Join
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted">Saved</p>
        <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
          Wishlist
        </h1>
        <p className="mt-2 text-sm text-muted">
          {items.length === 0 ? "Nothing saved yet." : `${items.length} saved style${items.length === 1 ? "" : "s"}`}
        </p>

        {items.length === 0 ? (
          <div className="mt-12 rounded-[1.75rem] border border-dashed border-line bg-stone/50 px-6 py-16 text-center">
            <Heart className="mx-auto h-8 w-8 text-muted" />
            <p className="mt-4 text-sm text-muted">Tap the heart on products to save them here.</p>
            <Link
              to="/shop"
              className="mt-6 inline-flex rounded-full bg-deep px-5 py-3 text-xs font-bold uppercase tracking-wider text-paper hover:bg-accent"
            >
              Browse shop
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-2.5 gap-y-8 sm:gap-x-3 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {items.map((item) => (
              <div key={item.id} className="relative">
                <ProductCard product={item.product} />
                <button
                  type="button"
                  disabled={removing === item.product.id}
                  onClick={() => remove(item.product.id)}
                  className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-paper/95 text-vibrant shadow-md ring-1 ring-line transition hover:bg-accent-soft disabled:opacity-50"
                  aria-label="Remove from wishlist"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
