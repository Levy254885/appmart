import Link from "next/link";
import { notFound } from "next/navigation";
import { FulfilmentPanel } from "@/components/admin/FulfilmentPanel";
import { OrderActions } from "@/components/admin/OrderActions";
import { OrderSummary, statusLabel } from "@/components/orders/OrderSummary";
import { formatPrice } from "@/lib/utils/format";
import { getOrder, listRefunds } from "@/services/admin/orders";

export const metadata = { title: "Order" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const o = await getOrder((await params).id);
  if (!o) notFound();
  const refunds = await listRefunds(o.id);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h1 className="text-lg font-bold">{o.orderNumber}</h1><p className="text-sm text-muted">{statusLabel(o.status)} · payment {o.paymentStatus.replace(/_/g, " ")} · {o.paymentMethod.replace("_", " ")}</p></div>
        <Link href="/admin/orders" className="text-sm font-semibold text-brand hover:underline">All orders</Link>
      </div>
      {o.needsAttention && <p role="alert" className="rounded-card border border-danger bg-white p-3 text-sm text-danger">{o.needsAttention}</p>}
      <div className="grid gap-3 lg:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          <section className="rounded-card bg-white p-4 text-sm">
            <h2 className="mb-1 font-bold">Customer</h2>
            <p>{o.customer.name} · <a className="text-brand hover:underline" href={`mailto:${o.customer.email}`}>{o.customer.email}</a>{o.customer.phone && <> · {o.customer.phone}</>}</p>
            <p className="mt-1 text-xs text-muted">Payment reference: <span className="font-mono">{o.paymentReference}</span></p>
          </section>
          <OrderSummary order={o} />
          {["paid", "processing", "awaiting_supplier", "awaiting_fulfilment", "dispatched", "shipped", "delivered"].includes(o.status) && <FulfilmentPanel orderId={o.id} />}
          {refunds.length > 0 && (
            <section className="rounded-card bg-white p-4 text-sm"><h2 className="mb-1 font-bold">Refunds</h2>
              <ul className="space-y-1">{refunds.map((r) => <li key={r.id}>{formatPrice(r.amount, r.currency)} · <b>{r.status}</b> · {r.reason}</li>)}</ul></section>
          )}
        </div>
        <OrderActions order={o} />
      </div>
    </div>
  );
}
