import Image from "next/image";
import type { OrderView } from "@/types/orders";
import { STATUS_LABELS, type OrderStatus } from "@/lib/orders/status";
import { formatPrice } from "@/lib/utils/format";

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString() : "");
export const statusLabel = (s: string) => STATUS_LABELS[s as OrderStatus] ?? s.replace(/_/g, " ");

export function OrderSummary({ order: o }: { order: OrderView }) {
  return (
    <div className="space-y-3">
      <section className="rounded-card bg-white p-4">
        <h2 className="mb-2 text-sm font-bold">Items</h2>
        <ul className="divide-y">
          {o.items.map((i, idx) => (
            <li key={idx} className="flex gap-3 py-2 text-sm">
              <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded bg-surface">{i.image && <Image src={i.image} alt="" fill sizes="56px" className="object-cover" />}</span>
              <span className="min-w-0 flex-1"><span className="line-clamp-2">{i.name}</span>{i.attributes && <span className="block text-xs text-muted">{Object.values(i.attributes).join(" / ")}</span>}<span className="text-xs text-muted">{i.qty} × {formatPrice(i.unitPrice, o.currency)}</span></span>
              <span className="font-semibold">{formatPrice(i.lineTotal, o.currency)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t pt-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(o.subtotal, o.currency)}</dd></div>
          {o.bundles.map((b, i) => <div key={i} className="flex justify-between text-success"><dt>Bundle: {b.name}{b.sets > 1 ? ` ×${b.sets}` : ""}</dt><dd>-{formatPrice(b.amount, o.currency)}</dd></div>)}
          {o.couponDiscount > 0 && <div className="flex justify-between text-success"><dt>{o.referralCode ? "Referral discount" : `Coupon${o.couponCode ? ` (${o.couponCode})` : ""}`}</dt><dd>-{formatPrice(o.couponDiscount, o.currency)}</dd></div>}
          <div className="flex justify-between"><dt>Shipping ({o.shipping.method.name})</dt><dd>{o.shippingFee === 0 ? "Free" : formatPrice(o.shippingFee, o.currency)}</dd></div>
          <div className="flex justify-between border-t pt-2 text-base font-bold"><dt>Total</dt><dd>{formatPrice(o.total, o.currency)}</dd></div>
          {o.refundedTotal > 0 && <div className="flex justify-between text-muted"><dt>Refunded</dt><dd>{formatPrice(o.refundedTotal, o.currency)}</dd></div>}
        </dl>
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-card bg-white p-4 text-sm">
          <h2 className="mb-1 font-bold">Delivery address</h2>
          <p>{o.customer.name}<br />{o.shipping.line1}{o.shipping.line2 ? `, ${o.shipping.line2}` : ""}<br />{[o.shipping.city, o.shipping.region, o.shipping.postalCode].filter(Boolean).join(", ")}<br />{o.shipping.country}</p>
          <p className="mt-1 text-xs text-muted">Estimated {o.shipping.method.minDays}-{o.shipping.method.maxDays} days after dispatch</p>
          {o.tracking && <p className="mt-2"><b>{o.tracking.courier}</b> tracking: <span className="font-mono">{o.tracking.trackingNumber}</span>{o.tracking.estimatedDelivery && <span className="block text-xs text-muted">Expected {new Date(o.tracking.estimatedDelivery).toLocaleDateString()}</span>}</p>}
        </div>
        <div className="rounded-card bg-white p-4 text-sm">
          <h2 className="mb-1 font-bold">Progress</h2>
          <ol className="space-y-1">{o.history.map((h, i) => <li key={i}><b>{statusLabel(h.status)}</b> <span className="text-xs text-muted">{when(h.at)}{h.note ? ` · ${h.note}` : ""}</span></li>)}</ol>
        </div>
      </section>
    </div>
  );
}
