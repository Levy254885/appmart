"use client";
import { useEffect, useState } from "react";
import type { Product } from "@/types";
import { ProductRail } from "@/components/storefront/ProductRail";

/** Personalised for signed-in customers (from what they bought or saved); a general mix for everyone else. */
export function RecommendedRail() {
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/recommendations").then((r) => (r.ok ? r.json() : { products: [] })).then((d: { products: Product[] }) => !cancelled && setProducts(d.products ?? [])).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  return <ProductRail title="Recommended for you" products={products} />;
}
