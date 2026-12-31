import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { statusLabel } from "@/components/orders/OrderSummary";
import { requireUser } from "@/lib/auth/server";
import { formatPrice } from "@/lib/utils/format";
import { listMyOrders } from "@/services/orders";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default async function OrdersPage() {
  const s = await requireUser("/account/orders");
  const orders = await listMyOrders(s.uid);
  return (
    <Container className="py-4">
      <h1 className="mb-3 text-lg font-bold">My orders</h1>
      {orders.length === 0 ? (
        <div className="rounded-card bg-white p-8 text-center"><p className="font-semibold">No orders yet</p><Link href="/" className="mt-2 inline-block font-semibold text-brand hover:underline">Start shopping</Link></div>
      ) : (
        <ul className="space-y-2">
          {orders.map((o) => (
            <li key={o.id}><Link href={`/account/orders/${o.id}`} className="flex items-center justify-between gap-3 rounded-card bg-white p-3 text-sm hover:shadow-md">
              <span><b>{o.orderNumber}</b><span className="block text-xs text-muted">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""} · {o.items.reduce((n, i) => n + i.qty, 0)} items</span></span>
              <span className="text-right"><b>{formatPrice(o.total, o.currency)}</b><span className="block text-xs text-muted">{statusLabel(o.status)}</span></span>
            </Link></li>
          ))}
        </ul>
      )}
    </Container>
  );
}
