"use client";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/contexts/CartContext";
import { track } from "@/lib/analytics";
import { Button } from "@/components/ui/Button";
import type { BundleDisplay } from "@/services/bundles";

export function AddBundle({ bundle }: { bundle: BundleDisplay }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <Button onClick={() => { for (const i of bundle.items) add({ productId: i.productId, variationId: i.variationId, qty: i.qty }); track({ type: "add_to_cart", currency: bundle.currency, value: bundle.price, item: { id: bundle.id, name: bundle.name, price: bundle.price } }); setDone(true); }}>Add bundle to cart</Button>
      {done && <span role="status" className="text-sm text-success">Added. <Link href="/cart" className="font-semibold underline">View cart</Link></span>}
    </div>
  );
}
