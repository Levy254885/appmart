"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

type Result = "ok" | "login" | "error";
interface WishlistState {
  has: (id: string) => boolean;
  toggle: (id: string) => Promise<Result>;
}

const Ctx = createContext<WishlistState>({ has: () => false, toggle: async () => "login" });
export const useWishlist = () => useContext(Ctx);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) return setIds(new Set());
    let cancelled = false;
    fetch("/api/wishlist")
      .then((r) => (r.ok ? r.json() : { productIds: [] }))
      .then((d: { productIds: string[] }) => !cancelled && setIds(new Set(d.productIds)))
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [user]);

  const toggle = useCallback(async (id: string): Promise<Result> => {
    if (!user) return "login";
    const adding = !ids.has(id);
    const apply = (add: boolean) => setIds((prev) => { const n = new Set(prev); if (add) n.add(id); else n.delete(id); return n; });
    apply(adding); // optimistic
    try {
      const res = adding
        ? await fetch("/api/wishlist", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: id }) })
        : await fetch(`/api/wishlist?productId=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.status === 401) { apply(!adding); return "login"; }
      if (!res.ok) { apply(!adding); return "error"; }
      return "ok";
    } catch {
      apply(!adding);
      return "error";
    }
  }, [user, ids]);

  const value = useMemo(() => ({ has: (id: string) => ids.has(id), toggle }), [ids, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
