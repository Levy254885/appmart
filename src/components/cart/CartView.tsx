"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { getReferral } from "@/lib/attribution";
import { useCart } from "@/contexts/CartContext";
import type { PricedCart } from "@/services/checkout/price-cart";
import { computeTotals } from "@/lib/pricing/totals";
import { formatPrice } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";

export function CartView() {
  const { items, setQty, remove } = useCart();
  const [cart, setCart] = useState<PricedCart | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [error, setError] = useState<string | null>(null);
  const sig = JSON.stringify(items);
  useEffect(() => { const r = getReferral(); if (r) { setCoupon((c) => c || r); setCouponInput((c) => c || r); } }, []);

  useEffect(() => {
    if (items.length === 0) { setCart(null); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const res = await fetch("/api/cart/price", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, couponCode: coupon || undefined }), signal: ctrl.signal }).catch(() => null);
      if (!res) return;
      const data = await res.json().catch(() => null);
      if (!res.ok) return setError(data?.error ?? "Could not load your cart.");
      setError(null);
      setCart(data as PricedCart);
      (data as PricedCart).removedKeys.forEach(remove); // items that no longer exist
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, coupon]);

  if (items.length === 0) {
    return (
      <div className="rounded-card bg-white p-8 text-center">
        <p className="font-semibold">Your cart is empty</p>
        <Link href="/" className="mt-2 inline-block font-semibold text-brand hover:underline">Continue shopping</Link>
      </div>
    );
  }
  if (!cart) return <p className="rounded-card bg-white p-8 text-center text-sm text-muted" role="status">{error ?? "Loading your cart…"}</p>;

  const buyable = cart.lines.filter((l) => l.qty > 0);
  const totals = computeTotals(buyable, cart.discount, 0, false);
  const cur = cart.currency ?? "USD";
  const blocked = buyable.length === 0 || cart.lines.some((l) => l.qty < l.requestedQty);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <ul className="space-y-2">
        {cart.lines.map((l) => (
          <li key={l.key} className="flex gap-3 rounded-card bg-white p-3">
            <Link href={`/products/${l.slug}`} className="relative h-20 w-20 shrink-0 overflow-hidden rounded bg-surface">
              <Image src={l.image ?? "/placeholder-product.svg"} alt="" fill sizes="80px" className="object-cover" />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/products/${l.slug}`} className="line-clamp-2 text-sm hover:text-brand">{l.name}</Link>
              {l.attributes && <p className="text-xs text-muted">{Object.values(l.attributes).join(" / ")}</p>}
              <p className="mt-1 text-sm font-bold">{formatPrice(l.unitPrice, l.currency)}{l.compareAt && l.compareAt > l.unitPrice && <span className="ml-2 text-xs font-normal text-muted line-through">{formatPrice(l.compareAt, l.currency)}</span>}</p>
              {l.issue && <p role="alert" className="text-xs text-danger">{l.issue}</p>}
              <div className="mt-2 flex items-center justify-between">
                <div className="flex items-center rounded-card border">
                  <button type="button" aria-label="Decrease quantity" className="p-1.5" onClick={() => setQty(l.key, l.requestedQty - 1)}><Minus className="h-4 w-4" /></button>
                  <span className="w-8 text-center text-sm" aria-live="polite">{l.requestedQty}</span>
                  <button type="button" aria-label="Increase quantity" className="p-1.5" disabled={l.requestedQty >= l.stock} onClick={() => setQty(l.key, l.requestedQty + 1)}><Plus className="h-4 w-4" /></button>
                </div>
                <button type="button" aria-label={`Remove ${l.name}`} className="p-1.5 text-muted hover:text-danger" onClick={() => remove(l.key)}><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="h-fit space-y-3 rounded-card bg-white p-4 text-sm">
        <h2 className="font-bold">Order summary</h2>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setCoupon(couponInput.trim().toUpperCase()); }}>
          <input aria-label="Coupon code" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Coupon code" className="h-9 min-w-0 flex-1 rounded-card border px-2 uppercase" />
          <Button type="submit" variant="outline" className="h-9">Apply</Button>
        </form>
        {cart.coupon && <p role="status" className={cart.coupon.ok ? "text-success" : "text-danger"}>{cart.coupon.ok ? `Coupon ${cart.coupon.code} applied${cart.freeShipping ? ": free shipping" : ""}` : cart.coupon.reason}</p>}
        <dl className="space-y-1">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(totals.subtotal, cur)}</dd></div>
          {cart.bundles.map((b) => <div key={b.id} className="flex justify-between text-success"><dt>Bundle: {b.name}{b.sets > 1 ? ` ×${b.sets}` : ""}</dt><dd>-{formatPrice(b.amount, cur)}</dd></div>)}
          {cart.couponDiscount > 0 && <div className="flex justify-between text-success"><dt>{cart.coupon?.kind === "referral" ? "Referral discount" : "Coupon"}</dt><dd>-{formatPrice(cart.couponDiscount, cur)}</dd></div>}
          <div className="flex justify-between text-muted"><dt>Shipping</dt><dd>{cart.freeShipping ? "Free" : "Calculated at checkout"}</dd></div>
          <div className="flex justify-between border-t pt-2 text-base font-bold"><dt>Total before shipping</dt><dd>{formatPrice(totals.total, cur)}</dd></div>
        </dl>
        {blocked && <p className="text-xs text-danger">Fix the items marked above before checking out.</p>}
        {blocked ? <Button disabled className="w-full">Checkout</Button> : <Link href="/checkout" className="flex h-10 w-full items-center justify-center rounded-card bg-brand font-semibold text-white hover:bg-brand-dark">Checkout</Link>}
        <p className="text-xs text-muted">Prices and stock are confirmed again when you pay.</p>
      </aside>
    </div>
  );
}
