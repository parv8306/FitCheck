import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layout } from "../components/Layout";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { api } from "../api/client";
import { formatINR } from "../lib/utils";

export default function CartPage() {
  const { items, removeItem, clear, total } = useCart();
  const { user } = useAuth();
  const nav = useNavigate();
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function checkout() {
    if (!user) {
      nav("/login");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api.placeOrder(
        items.map((i) => ({
          productId: i.productId,
          size: i.size,
          qty: i.qty,
        }))
      );
      clear();
      setMsg(`Order ${data.order.id.slice(-6)} confirmed (simulated checkout).`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-4xl text-ink">Bag</h1>
        {items.length === 0 ? (
          <p className="mt-6 text-muted">
            Empty.{" "}
            <Link to="/shop/men" className="text-accent hover:underline">
              Continue shopping
            </Link>
          </p>
        ) : (
          <div className="mt-8 space-y-4">
            {items.map((i) => (
              <div
                key={`${i.productId}-${i.size}`}
                className="flex gap-4 border border-line bg-stone p-4"
              >
                <img src={i.imageUrl} alt="" className="h-24 w-20 object-cover" />
                <div className="flex-1">
                  <p className="text-ink">{i.name}</p>
                  <p className="text-sm text-muted">
                    Size {i.size} · Qty {i.qty}
                  </p>
                  <p className="mt-1 tabular-nums">{formatINR(i.price * i.qty)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(i.productId, i.size)}
                  className="text-xs text-vibrant hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-line pt-6">
              <p className="text-lg font-semibold tabular-nums">{formatINR(total)}</p>
              <button
                type="button"
                disabled={busy}
                onClick={checkout}
                className="bg-accent px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-black"
              >
                {busy ? "Placing…" : "Checkout"}
              </button>
            </div>
          </div>
        )}
        {msg && <p className="mt-4 text-accent">{msg}</p>}
        {error && <p className="mt-4 text-vibrant">{error}</p>}
      </div>
    </Layout>
  );
}
