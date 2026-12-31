"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { mergeCarts, lineKey, type CartLine } from "@/lib/cart-merge";

export { lineKey, type CartLine };
const GUEST_KEY = "cart-v1"; // the cart of a visitor who is NOT signed in

interface CartState {
  items: CartLine[];
  count: number;
  add: (line: CartLine) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
}
const Ctx = createContext<CartState>({ items: [], count: 0, add: () => {}, setQty: () => {}, remove: () => {}, clear: () => {} });
export const useCart = () => useContext(Ctx);

function readGuest(): CartLine[] {
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.productId === "string" && Number.isInteger(x.qty) && x.qty > 0).slice(0, 50) : [];
  } catch { return []; }
}
const clearGuest = () => { try { localStorage.removeItem(GUEST_KEY); } catch { /* storage unavailable */ } };

/**
 * Visitors: the cart lives in this browser (ids and quantities only).
 * Signed-in customers: the cart lives on the server. When someone signs in, the items they added as a visitor are
 * merged into their saved cart ONCE and the browser copy is deleted, so refreshing the page can never merge (and double) it again.
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [synced, setSynced] = useState(false);
  const wasSignedIn = useRef(false);

  useEffect(() => { setItems(readGuest()); setReady(true); }, []);

  // Only a visitor's cart is stored in the browser.
  useEffect(() => {
    if (!ready || loading || user) return;
    try { localStorage.setItem(GUEST_KEY, JSON.stringify(items)); } catch { /* storage unavailable */ }
  }, [items, ready, loading, user]);

  useEffect(() => {
    if (!ready || loading) return;
    if (!user) {
      setSynced(false);
      if (wasSignedIn.current) { wasSignedIn.current = false; setItems([]); clearGuest(); } // signed out: leave nothing behind on a shared device
      return;
    }
    wasSignedIn.current = true;
    let cancelled = false;
    (async () => {
      let server: CartLine[] = [];
      try { const r = await fetch("/api/cart"); if (r.ok) server = ((await r.json()) as { items?: CartLine[] }).items ?? []; } catch { /* offline: start from the visitor cart */ }
      if (cancelled) return;
      const guest = readGuest(); // what they added before signing in (deleted below, so it is merged exactly once)
      clearGuest();
      setItems(mergeCarts(server, guest)); // computed from the two sources, never from the current state: safe to run twice
      setSynced(true);
    })();
    return () => { cancelled = true; };
  }, [user, loading, ready]);

  // Signed-in carts are saved to the server shortly after every change.
  useEffect(() => {
    if (!user || !synced) return;
    const t = setTimeout(() => { void fetch("/api/cart", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) }).catch(() => undefined); }, 600);
    return () => clearTimeout(t);
  }, [items, user, synced]);

  const add = useCallback((line: CartLine) => setItems((cur) => mergeCarts(cur, [line])), []);
  const setQty = useCallback((key: string, qty: number) => setItems((cur) => (qty <= 0 ? cur.filter((l) => lineKey(l) !== key) : cur.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(99, qty) } : l)))), []);
  const remove = useCallback((key: string) => setItems((cur) => cur.filter((l) => lineKey(l) !== key)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(() => ({ items, count: items.reduce((n, l) => n + l.qty, 0), add, setQty, remove, clear }), [items, add, setQty, remove, clear]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
