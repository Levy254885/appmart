"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

export interface CartLine { productId: string; variationId?: string; qty: number }
const KEY = "cart-v1";
export const lineKey = (l: { productId: string; variationId?: string }) => `${l.productId}:${l.variationId ?? ""}`;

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

function readLocal(): CartLine[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.productId === "string" && Number.isInteger(x.qty) && x.qty > 0).slice(0, 50) : [];
  } catch { return []; }
}

function merge(a: CartLine[], b: CartLine[]): CartLine[] {
  const m = new Map<string, CartLine>();
  for (const l of [...a, ...b]) { const k = lineKey(l); const p = m.get(k); m.set(k, { ...l, qty: Math.min(99, (p?.qty ?? 0) + l.qty) }); }
  return Array.from(m.values()).slice(0, 50);
}

/** Guest cart lives in localStorage (ids + quantities only). Signed-in carts sync to the server. */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [synced, setSynced] = useState(false);
  const wasSignedIn = useRef(false);

  useEffect(() => { setItems(readLocal()); setHydrated(true); }, []);
  useEffect(() => { if (hydrated) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* storage unavailable */ } } }, [items, hydrated]);

  // On sign-in merge the guest cart with the saved one; on sign-out clear this device's cart.
  useEffect(() => {
    if (!hydrated || loading) return;
    if (!user) {
      setSynced(false);
      if (wasSignedIn.current) { wasSignedIn.current = false; setItems([]); }
      return;
    }
    wasSignedIn.current = true;
    let cancelled = false;
    fetch("/api/cart").then((r) => (r.ok ? r.json() : { items: [] })).then((d: { items: CartLine[] }) => {
      if (cancelled) return;
      setItems((local) => merge(local, d.items ?? []));
      setSynced(true);
    }).catch(() => !cancelled && setSynced(true));
    return () => { cancelled = true; };
  }, [user, loading, hydrated]);

  useEffect(() => {
    if (!user || !synced) return;
    const t = setTimeout(() => { void fetch("/api/cart", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) }).catch(() => undefined); }, 600);
    return () => clearTimeout(t);
  }, [items, user, synced]);

  const add = useCallback((line: CartLine) => setItems((cur) => merge(cur, [line])), []);
  const setQty = useCallback((key: string, qty: number) => setItems((cur) => (qty <= 0 ? cur.filter((l) => lineKey(l) !== key) : cur.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(99, qty) } : l)))), []);
  const remove = useCallback((key: string) => setItems((cur) => cur.filter((l) => lineKey(l) !== key)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(() => ({ items, count: items.reduce((n, l) => n + l.qty, 0), add, setQty, remove, clear }), [items, add, setQty, remove, clear]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
