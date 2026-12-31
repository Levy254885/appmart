"use client";
import { useState } from "react";
import { availableMethods, type ShippingMethod } from "@/lib/shipping/select";
import { formatPrice } from "@/lib/utils/format";

const regionName = (c: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c; } catch { return c; } };

/** Delivery methods are public information; fees are for this product's price and currency (final fees are confirmed at checkout). */
export function DeliveryEstimate({ methods, currency, price }: { methods: ShippingMethod[]; currency: string; price: number }) {
  const countries = Array.from(new Set(methods.filter((m) => m.currency === currency).map((m) => m.country))).sort();
  const [country, setCountry] = useState("");
  if (countries.length === 0) return <p className="text-sm text-muted">Delivery options are shown at checkout.</p>;
  const opts = country ? availableMethods(methods.filter((m) => !m.regions?.length), country, undefined, currency, price) : [];
  const regional = country && methods.some((m) => m.country === country && m.regions?.length);
  return (
    <div className="text-sm">
      <label className="block"><span className="font-semibold">Delivery estimate</span>
        <select className="mt-1 h-9 w-full rounded-card border px-2" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">Choose your country…</option>{countries.map((c) => <option key={c} value={c}>{regionName(c)}</option>)}
        </select></label>
      {country && <ul className="mt-2 space-y-1" aria-live="polite">{opts.map((o) => <li key={o.id}><b>{o.name}</b>: {o.fee === 0 ? "free" : formatPrice(o.fee, currency)}, about {o.minDays === o.maxDays ? o.minDays : `${o.minDays}-${o.maxDays}`} days after dispatch</li>)}</ul>}
      {regional && <p className="mt-1 text-xs text-muted">Some regions have their own rates; the exact fee for your address is confirmed at checkout.</p>}
    </div>
  );
}
