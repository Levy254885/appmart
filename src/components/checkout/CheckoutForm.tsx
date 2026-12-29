"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCart } from "@/contexts/CartContext";
import { track } from "@/lib/analytics";
import { getAffiliate, getReferral } from "@/lib/attribution";
import type { AddressView } from "@/services/addresses";
import type { PricedCart } from "@/services/checkout/price-cart";
import type { ShippingOption } from "@/lib/shipping/select";
import { computeTotals } from "@/lib/pricing/totals";
import { formatPrice } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { fieldClass } from "@/lib/admin/use-crud";

interface Props {
  addresses: AddressView[];
  countries: string[];
  methods: { card: boolean; mobile_money: boolean };
  defaults: { name: string; phone: string; country: string };
}

const regionName = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code; } catch { return code; } };

function TextField({ label, value, onChange, ...p }: { label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <label className="block text-sm"><span className="font-semibold">{label}</span><input {...p} className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)} /></label>
  );
}

export function CheckoutForm({ addresses, countries, methods, defaults }: Props) {
  const { items } = useCart();
  const def = addresses.find((a) => a.isDefault);
  const fromAddress = (a?: AddressView) => ({
    name: a?.name ?? defaults.name, phone: a?.phone ?? defaults.phone,
    country: countries.includes(a?.country ?? defaults.country) ? (a?.country ?? defaults.country) : countries[0] ?? "",
    region: a?.region ?? "", city: a?.city ?? "", line1: a?.line1 ?? "", line2: a?.line2 ?? "", postalCode: a?.postalCode ?? "",
  });
  const [f, setF] = useState(fromAddress(def));
  const [coupon, setCoupon] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [payment, setPayment] = useState<"card" | "mobile_money">(methods.card ? "card" : "mobile_money");
  const [cart, setCart] = useState<PricedCart | null>(null);
  const [options, setOptions] = useState<ShippingOption[]>([]);
  const [shippingId, setShippingId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const key = useRef(crypto.randomUUID());
  const began = useRef(false);
  useEffect(() => { const r = getReferral(); if (r) { setCoupon((c) => c || r); setCouponInput((c) => c || r); } }, []);
  const sig = JSON.stringify(items);
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (items.length === 0 || !f.country) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const res = await fetch("/api/shipping/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items, couponCode: coupon || undefined, country: f.country, region: f.region || undefined }), signal: ctrl.signal }).catch(() => null);
      if (!res) return;
      const data = await res.json().catch(() => null);
      if (!res.ok) return setError(data?.error ?? "Could not load delivery options.");
      setError(null);
      setCart(data.cart);
      setOptions(data.options);
      setShippingId((cur) => (data.options.some((o: ShippingOption) => o.id === cur) ? cur : data.options[0]?.id ?? ""));
    }, 300);
    return () => { clearTimeout(t); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, coupon, f.country, f.region]);

  const chosen = options.find((o) => o.id === shippingId);
  const lines = useMemo(() => (cart?.lines ?? []).filter((l) => l.qty > 0), [cart]);
  const totals = computeTotals(lines, cart?.discount ?? 0, chosen?.fee ?? 0, cart?.freeShipping ?? false);
  const cur = cart?.currency ?? "USD";
  useEffect(() => {
    if (!began.current && cart && lines.length > 0) {
      began.current = true;
      track({ type: "begin_checkout", currency: cart.currency ?? "USD", value: totals.subtotal, items: lines.map((l) => ({ id: l.productId, name: l.name, price: l.unitPrice, qty: l.qty })) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart]);
  const itemsChanged = Boolean(cart?.lines.some((l) => l.qty < l.requestedQty));

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen) return setError("Choose a delivery option.");
    setBusy(true);
    setError(null);
    const res = await fetch("/api/payments/paystack/initialize", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idempotencyKey: key.current, items, couponCode: coupon || undefined,
        contact: { name: f.name, phone: f.phone },
        shipping: { country: f.country, region: f.region || undefined, city: f.city, line1: f.line1, line2: f.line2 || undefined, postalCode: f.postalCode || undefined },
        shippingMethodId: shippingId, paymentMethod: payment, affiliateCode: getAffiliate() ?? undefined,
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.ok && data?.authorizationUrl) { window.location.assign(data.authorizationUrl); return; }
    setBusy(false);
    key.current = crypto.randomUUID(); // a failed attempt must not be replayed with the same key
    setError(data?.issues?.map((i: { path: string; message: string }) => `${i.path}: ${i.message}`).join(" · ") ?? data?.error ?? "Network error. You have not been charged.");
  }

  if (items.length === 0) return <div className="rounded-card bg-white p-8 text-center"><p className="font-semibold">Your cart is empty</p><Link href="/" className="mt-2 inline-block font-semibold text-brand hover:underline">Continue shopping</Link></div>;

  return (
    <form onSubmit={pay} className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        {addresses.length > 0 && (
          <label className="block rounded-card bg-white p-4 text-sm"><span className="font-semibold">Use a saved address</span>
            <select className={fieldClass} defaultValue={def?.id ?? ""} onChange={(e) => setF(fromAddress(addresses.find((a) => a.id === e.target.value)))}>
              <option value="">Enter a new address</option>
              {addresses.map((a) => <option key={a.id} value={a.id}>{a.label || a.line1}, {a.city}</option>)}
            </select>
          </label>
        )}
        <section className="space-y-3 rounded-card bg-white p-4"><h2 className="font-bold">1. Contact</h2>
          <TextField label="Full name" value={f.name} onChange={(v) => set("name", v)} required maxLength={80} autoComplete="name" />
          <TextField label="Phone" value={f.phone} onChange={(v) => set("phone", v)} type="tel" required autoComplete="tel" placeholder="+000 000 000 000" />
        </section>
        <section className="space-y-3 rounded-card bg-white p-4"><h2 className="font-bold">2. Delivery address</h2>
          <label className="block text-sm"><span className="font-semibold">Country</span>
            <select className={fieldClass} value={f.country} required onChange={(e) => set("country", e.target.value)}>{countries.map((c) => <option key={c} value={c}>{regionName(c)}</option>)}</select>
          </label>
          <TextField label="Region / state" value={f.region} onChange={(v) => set("region", v)} autoComplete="address-level1" />
          <TextField label="City / town" value={f.city} onChange={(v) => set("city", v)} required autoComplete="address-level2" />
          <TextField label="Street address" value={f.line1} onChange={(v) => set("line1", v)} required autoComplete="address-line1" />
          <TextField label="Apartment, landmark (optional)" value={f.line2} onChange={(v) => set("line2", v)} autoComplete="address-line2" />
          <TextField label="Postal code (optional)" value={f.postalCode} onChange={(v) => set("postalCode", v)} autoComplete="postal-code" />
        </section>
        <section className="space-y-2 rounded-card bg-white p-4"><h2 className="font-bold">3. Delivery method</h2>
          {options.length === 0 ? <p className="text-sm text-muted" role="status">No delivery is available to this address for the items in your cart.</p> : options.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-card border p-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-light">
              <span className="flex items-center gap-2"><input type="radio" name="ship" checked={shippingId === o.id} onChange={() => setShippingId(o.id)} /><span><b>{o.name}</b><span className="block text-xs text-muted">Estimated {o.minDays === o.maxDays ? `${o.minDays}` : `${o.minDays}-${o.maxDays}`} days</span></span></span>
              <b>{o.fee === 0 ? "Free" : formatPrice(o.fee, cur)}</b>
            </label>
          ))}
        </section>
        <section className="space-y-2 rounded-card bg-white p-4"><h2 className="font-bold">4. Payment</h2>
          {methods.card && <label className="flex items-center gap-2 text-sm"><input type="radio" name="pay" checked={payment === "card"} onChange={() => setPayment("card")} /> Card</label>}
          {methods.mobile_money && <label className="flex items-center gap-2 text-sm"><input type="radio" name="pay" checked={payment === "mobile_money"} onChange={() => setPayment("mobile_money")} /> Mobile money (e.g. M-Pesa where available)</label>}
          <p className="text-xs text-muted">You will complete payment securely on Paystack. Your order is confirmed only after Paystack confirms the payment.</p>
        </section>
      </div>

      <aside className="h-fit space-y-3 rounded-card bg-white p-4 text-sm lg:sticky lg:top-20">
        <h2 className="font-bold">Order summary</h2>
        <ul className="space-y-1">{lines.map((l) => <li key={l.key} className="flex justify-between gap-2"><span className="truncate">{l.qty} × {l.name}</span><span>{formatPrice(l.unitPrice * l.qty, l.currency)}</span></li>)}</ul>
        <div className="flex gap-2">
          <input aria-label="Coupon code" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Coupon code" className="h-9 min-w-0 flex-1 rounded-card border px-2 uppercase" />
          <Button type="button" variant="outline" className="h-9" onClick={() => setCoupon(couponInput.trim().toUpperCase())}>Apply</Button>
        </div>
        {cart?.coupon && <p role="status" className={cart.coupon.ok ? "text-success" : "text-danger"}>{cart.coupon.ok ? `Coupon ${cart.coupon.code} applied` : cart.coupon.reason}</p>}
        <dl className="space-y-1 border-t pt-2">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(totals.subtotal, cur)}</dd></div>
          {cart?.bundles.map((b) => <div key={b.id} className="flex justify-between text-success"><dt>Bundle: {b.name}{b.sets > 1 ? ` ×${b.sets}` : ""}</dt><dd>-{formatPrice(b.amount, cur)}</dd></div>)}
          {(cart?.couponDiscount ?? 0) > 0 && <div className="flex justify-between text-success"><dt>{cart?.coupon?.kind === "referral" ? "Referral discount" : "Coupon"}</dt><dd>-{formatPrice(cart!.couponDiscount, cur)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping</dt><dd>{chosen ? (totals.shipping === 0 ? "Free" : formatPrice(totals.shipping, cur)) : "-"}</dd></div>
          <div className="flex justify-between border-t pt-2 text-base font-bold"><dt>Total</dt><dd>{formatPrice(totals.total, cur)}</dd></div>
        </dl>
        {itemsChanged && <p role="alert" className="text-danger">Some items changed. <Link href="/cart" className="font-semibold underline">Review your cart</Link>.</p>}
        {error && <p role="alert" className="text-danger">{error}</p>}
        <Button type="submit" disabled={busy || !chosen || itemsChanged || lines.length === 0} className="w-full">{busy ? "Starting payment…" : `Pay ${formatPrice(totals.total, cur)}`}</Button>
      </aside>
    </form>
  );
}
