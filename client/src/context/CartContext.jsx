import { createContext, useContext, useEffect, useState } from "react";

const CartContext = createContext(null);
const KEY = "fc_cart_v2";
export const MAX_ITEM_QTY = 5;

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  function addItem(item) {
    const addQty = Math.max(1, item.qty || 1);
    let limited = false;

    setItems((prev) => {
      const idx = prev.findIndex(
        (p) => p.productId === item.productId && p.size === item.size
      );
      if (idx >= 0) {
        const current = prev[idx].qty;
        if (current >= MAX_ITEM_QTY) {
          limited = true;
          return prev;
        }
        const next = [...prev];
        const newQty = Math.min(MAX_ITEM_QTY, current + addQty);
        if (newQty === current) {
          limited = true;
          return prev;
        }
        next[idx] = { ...next[idx], qty: newQty };
        if (newQty < current + addQty) limited = true;
        return next;
      }
      const initialQty = Math.min(MAX_ITEM_QTY, addQty);
      if (addQty > MAX_ITEM_QTY) limited = true;
      return [...prev, { ...item, qty: initialQty }];
    });

    return !limited;
  }

  function removeItem(productId, size) {
    setItems((prev) =>
      prev.filter((p) => !(p.productId === productId && p.size === size))
    );
  }

  function clear() {
    setItems([]);
  }

  const count = items.reduce((s, i) => s + i.qty, 0);
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <CartContext.Provider
      value={{ items, addItem, removeItem, clear, count, total, maxItemQty: MAX_ITEM_QTY }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
