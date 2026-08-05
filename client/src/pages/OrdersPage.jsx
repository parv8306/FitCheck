import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layout } from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { api } from "../api/client";
import { formatINR } from "../lib/utils";

export default function OrdersPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    if (!user) return;
    api.myOrders().then((d) => setOrders(d.orders));
  }, [user]);

  if (!user) {
    return (
      <Layout>
        <div className="p-16 text-center">
          <button type="button" onClick={() => nav("/login")} className="text-accent">
            Sign in to view orders
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-4xl text-ink">Your orders</h1>
        <div className="mt-8 space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="border border-line bg-stone p-5">
              <div className="flex justify-between text-sm">
                <span className="text-muted">
                  {new Date(o.createdAt).toLocaleString()} · {o.status}
                </span>
                <span className="font-semibold tabular-nums">{formatINR(o.total)}</span>
              </div>
              <ul className="mt-3 space-y-1 text-sm text-ink">
                {o.items.map((i) => (
                  <li key={i.id}>
                    {i.name} · {i.size} × {i.qty}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {orders.length === 0 && (
            <p className="text-muted">
              No orders yet.{" "}
              <Link to="/shop/men" className="text-accent">
                Shop
              </Link>
            </p>
          )}
        </div>
      </div>
    </Layout>
  );
}
