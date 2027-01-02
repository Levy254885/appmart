import { formatPrice } from "@/lib/utils/format";
import { listPayments } from "@/services/admin/orders";

export const metadata = { title: "Payments" };

export default async function Page() {
  const rows = await listPayments();
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Payments</h1>
      {rows.length === 0 ? <p className="rounded-card bg-white p-8 text-center text-sm text-muted">No payments recorded yet. Payments appear here only after Paystack confirms them.</p> : (
        <div className="overflow-x-auto rounded-card bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Reference</th><th className="p-3 font-medium">Order</th><th className="p-3 font-medium">Amount</th><th className="p-3 font-medium">Channel</th><th className="p-3 font-medium">Status</th><th className="p-3 font-medium">Date</th></tr></thead>
            <tbody>{rows.map((p) => (
              <tr key={p.reference} className="border-b last:border-0"><td className="p-3 font-mono text-xs">{p.reference}</td><td className="p-3">{p.orderNumber ?? "-"}</td>
                <td className="p-3">{p.amount !== undefined && p.currency ? formatPrice(p.amount, p.currency) : "-"}</td><td className="p-3">{p.channel ?? "-"}</td>
                <td className={`p-3 font-medium ${p.status === "mismatch" ? "text-danger" : ""}`}>{p.status}</td><td className="p-3 text-muted">{p.createdAt ? new Date(p.createdAt).toLocaleString() : ""}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">Refunds are requested from each order. A &quot;mismatch&quot; means Paystack reported a different amount or currency than the order, so the order was not marked paid.</p>
    </div>
  );
}
