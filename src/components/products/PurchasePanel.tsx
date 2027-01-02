"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/contexts/CartContext";
import { track } from "@/lib/analytics";
import { Minus, Plus } from "lucide-react";
import type { Product } from "@/types";
import { discountPercent, formatPrice } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { WishlistButton } from "@/components/products/WishlistButton";
import { cn } from "@/lib/utils/cn";

export function PurchasePanel({ product }: { product: Product }) {
  const variations = useMemo(() => product.variations ?? [], [product.variations]);
  const attributeNames = useMemo(() => Array.from(new Set(variations.flatMap((v) => Object.keys(v.attributes)))), [variations]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);

  const variation = variations.find((v) => attributeNames.every((n) => v.attributes[n] === selected[n]));
  const needsChoice = attributeNames.length > 0 && !variation;

  // Variation price/stock override the product's when a full combination is chosen.
  const price = variation?.price ?? product.sellingPrice;
  const stock = variation ? variation.stock : attributeNames.length ? null : product.stock;
  const off = discountPercent(price, product.compareAtPrice);
  const maxQty = stock ?? 1;
  const effectiveQty = Math.min(qty, Math.max(1, maxQty));
  const canBuy = !needsChoice && stock !== null && stock > 0;
  const router = useRouter();
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  useEffect(() => {
    setQty((current) => Math.min(current, Math.max(1, maxQty)));
  }, [maxQty]);
  function addToCart(buyNow: boolean) {
    add({ productId: product.id, variationId: variation?.id, qty: effectiveQty });
    track({ type: "add_to_cart", currency: product.currency, value: price * effectiveQty, item: { id: product.id, name: product.name, price, qty: effectiveQty } });
    if (buyNow) router.push("/checkout");
    else setAdded(true);
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-2xl font-bold">{formatPrice(price, product.currency)}</span>
        {product.compareAtPrice && off && (
          <>
            <span className="text-sm text-muted line-through">{formatPrice(product.compareAtPrice, product.currency)}</span>
            <span className="rounded bg-brand-light px-1.5 text-sm font-semibold text-brand">-{off}%</span>
          </>
        )}
      </div>

      <p className={cn("mt-1 text-sm font-medium", stock === 0 ? "text-danger" : "text-success")}>
        {stock === null ? "Select options to see availability" : stock === 0 ? "Out of stock" : stock <= product.lowStockThreshold ? `Only ${stock} left` : "In stock"}
      </p>

      {attributeNames.map((name) => {
        const options = Array.from(new Set(variations.map((v) => v.attributes[name]).filter((o): o is string => Boolean(o))));
        return (
          <fieldset key={name} className="mt-4">
            <legend className="text-sm font-semibold">{name}</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {options.map((o) => (
                <button
                  key={o}
                  type="button"
                  aria-pressed={selected[name] === o}
                  onClick={() => setSelected((s) => ({ ...s, [name]: o }))}
                  className={cn("min-h-10 min-w-10 rounded-card border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand", selected[name] === o ? "border-2 border-brand bg-brand-light font-semibold text-brand ring-1 ring-brand/20" : "hover:border-ink")}
                >
                  {o}
                </button>
              ))}
            </div>
          </fieldset>
        );
      })}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold">Quantity</span>
        <div className="flex items-center rounded-card border">
          <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-2 disabled:cursor-not-allowed disabled:opacity-40"><Minus className="h-4 w-4" /></button>
          <span className="w-8 text-center text-sm" aria-live="polite">{effectiveQty}</span>
          <button type="button" aria-label="Increase quantity" disabled={!canBuy || effectiveQty >= maxQty} onClick={() => setQty((q) => Math.min(Math.max(1, maxQty), q + 1))} className="p-2 disabled:cursor-not-allowed disabled:opacity-40"><Plus className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-2">
        <Button disabled={!canBuy} onClick={() => addToCart(false)} className="min-w-0 px-2 text-xs sm:text-sm">Add to cart</Button>
        <Button variant="outline" disabled={!canBuy} onClick={() => addToCart(true)} className="min-w-0 px-2 text-xs sm:text-sm">Buy now</Button>
        <WishlistButton productId={product.id} className="h-10 w-11 rounded-card border" />
      </div>
      {added && <p role="status" className="mt-2 text-sm text-success">Added to your cart. <Link href="/cart" className="font-semibold underline">View cart</Link></p>}
      {needsChoice && <p className="mt-2 text-xs text-muted">Choose {attributeNames.join(", ").toLowerCase()} to continue.</p>}
    </div>
  );
}
