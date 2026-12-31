import Link from "next/link";
import { listSupplierOptions } from "@/services/admin/categories";
import { listSupplierOrders } from "@/services/admin/fulfilment";

export const metadata = { title: "Fulfilment" };
const STATUSES = ["pending", "confirmed", "unavailable", "dispatched", "delivered"];

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; supplier?: string }> }) {
  const f = await searchParams;
  const [rows, suppliers] = await Promise.all([listSupplierOrders({ status: f.status, supplierId: f.supplier }), listSupplierOptions()]);
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Supplier fulfilment</h1>
      <form className="flex flex-wrap gap-2">
        <select name="status" defaultValue={f.status ?? ""} aria-label="Status" className="h-10 rounded-card border bg-white px-2 text-sm"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="supplier" defaultValue={f.supplier ?? ""} aria-label="Supplier" className="h-10 rounded-card border bg-white px-2 text-sm"><option value="">All suppliers</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <button className="h-10 rounded-card border bg-white px-4 text-sm font-semibold">Filter</button>
      </form>
      {rows.length === 0 ? <p className="rounded-card bg-white p-8 text-center text-sm text-muted">Nothing here. Supplier orders appear automatically when an order is paid.</p> : (
        <div className="overflow-x-auto rounded-card bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Order</th><th className="p-3 font-medium">Supplier</th><th className="p-3 font-medium">Items</th><th className="p-3 font-medium">Status</th><th className="p-3 font-medium">Created</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="border-b last:border-0"><td className="p-3 font-medium"><Link href={`/admin/orders/${r.orderId}`} className="text-brand hover:underline">{r.orderNumber}</Link></td>
                <td className="p-3">{r.supplierName ?? <span className="text-danger">Unassigned</span>}</td><td className="p-3">{r.items.reduce((n, i) => n + i.qty, 0)}</td>
                <td className={`p-3 ${r.status === "unavailable" ? "font-semibold text-danger" : ""}`}>{r.status}</td><td className="p-3 text-muted">{r.createdAt ? new Date(r.createdAt).toLocaleString() : ""}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">Showing the latest 300. Open an order to confirm stock with the supplier, add tracking and mark delivery.</p>
    </div>
  );
}
