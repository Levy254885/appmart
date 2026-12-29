import Link from "next/link";
import { statusLabel } from "@/components/orders/OrderSummary";
import { ORDER_STATUSES } from "@/lib/orders/status";
import { formatPrice } from "@/lib/utils/format";
import { listOrders } from "@/services/admin/orders";

export const metadata = { title: "Orders" };
const PAY = ["pending", "paid", "failed", "expired", "partially_refunded", "refunded"];

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; payment?: string }> }) {
  const f = await searchParams;
  const orders = await listOrders(f);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as Array<[string, string]>).toString();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-lg font-bold">Orders</h1>
        <a href={`/api/admin/orders/export${qs ? `?${qs}` : ""}`} className="rounded-card border bg-white px-3 py-2 text-sm font-semibold">Export CSV</a></div>
      <form className="flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={f.q} placeholder="Order number, name, email, reference" aria-label="Search orders" className="h-10 w-72 rounded-card border bg-white px-3 text-sm" />
        <select name="status" defaultValue={f.status ?? ""} aria-label="Status" className="h-10 rounded-card border bg-white px-2 text-sm"><option value="">All statuses</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select>
        <select name="payment" defaultValue={f.payment ?? ""} aria-label="Payment" className="h-10 rounded-card border bg-white px-2 text-sm"><option value="">All payments</option>{PAY.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}</select>
        <button className="h-10 rounded-card border bg-white px-4 text-sm font-semibold">Filter</button>
      </form>
      {orders.length === 0 ? <p className="rounded-card bg-white p-8 text-center text-sm text-muted">No orders match.</p> : (
        <div className="overflow-x-auto rounded-card bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Order</th><th className="p-3 font-medium">Customer</th><th className="p-3 font-medium">Total</th><th className="p-3 font-medium">Payment</th><th className="p-3 font-medium">Status</th><th className="p-3 font-medium">Date</th></tr></thead>
            <tbody>{orders.map((o) => (
              <tr key={o.id} className="border-b last:border-0 hover:bg-surface/60">
                <td className="p-3 font-medium"><Link href={`/admin/orders/${o.id}`} className="text-brand hover:underline">{o.orderNumber}</Link>{o.needsAttention && <span className="ml-2 rounded bg-brand-light px-1.5 text-xs text-brand">attention</span>}</td>
                <td className="p-3">{o.customer.name}<span className="block text-xs text-muted">{o.customer.email}</span></td>
                <td className="p-3">{formatPrice(o.total, o.currency)}</td><td className="p-3">{o.paymentStatus.replace(/_/g, " ")}</td><td className="p-3">{statusLabel(o.status)}</td>
                <td className="p-3 text-muted">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">Showing the 300 most recent orders.</p>
    </div>
  );
}
