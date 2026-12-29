"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { track } from "@/lib/analytics";

const cls = "absolute bottom-[4.5rem] right-3 rounded-full bg-brand p-1.5 text-white disabled:opacity-50";

/** Products with options need a choice first, so they link to the product page instead. */
export function QuickAdd({ productId, slug, hasVariations, soldOut, name, price, currency }: { productId: string; slug: string; hasVariations: boolean; soldOut: boolean; name: string; price: number; currency: string }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  if (hasVariations) return <Link href={`/products/${slug}`} aria-label="Choose options" className={cls}><Plus className="h-4 w-4" /></Link>;
  return (
    <button type="button" disabled={soldOut} aria-label={done ? "Added to cart" : "Add to cart"} className={cls} onClick={() => { add({ productId, qty: 1 }); track({ type: "add_to_cart", currency, value: price, item: { id: productId, name, price } }); setDone(true); setTimeout(() => setDone(false), 1500); }}>
      {done ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
    </button>
  );
}
