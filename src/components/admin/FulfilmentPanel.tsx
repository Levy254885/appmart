import { FulfilmentActions } from "@/components/admin/FulfilmentActions";
import { listSupplierOptions } from "@/services/admin/categories";
import { listSupplierOrders } from "@/services/admin/fulfilment";

const badge: Record<string, string> = { pending: "bg-surface text-muted", confirmed: "bg-brand-light text-brand", dispatched: "bg-brand-light text-brand", delivered: "bg-success/10 text-success", unavailable: "bg-danger/10 text-danger" };

export async function FulfilmentPanel({ orderId }: { orderId: string }) {
  const [orders, suppliers] = await Promise.all([listSupplierOrders({ orderId }), listSupplierOptions()]);
  if (orders.length === 0) return <section className="rounded-card bg-white p-4 text-sm"><h2 className="mb-1 font-bold">Supplier fulfilment</h2><p className="text-muted">Created automatically once the order is paid.</p></section>;
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-bold">Supplier fulfilment</h2>
      {orders.map((so) => (
        <div key={so.id} className="rounded-card bg-white p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b>{so.supplierName ?? "Unassigned supplier"}</b>
            <span className={`rounded px-2 py-0.5 text-xs font-medium ${badge[so.status] ?? ""}`}>{so.status}</span>
          </div>
          <ul className="mt-2 space-y-0.5 text-xs">{so.items.map((i, k) => <li key={k}>{i.qty} × {i.name} <span className="text-muted">({i.sku}{i.unitCost ? `, cost ${i.unitCost}` : ""})</span></li>)}</ul>
          {so.confirmationNote && <p className="mt-1 text-xs text-muted">Note: {so.confirmationNote}</p>}
          {so.actualCost !== undefined && <p className="text-xs text-muted">Actual supplier cost: {so.actualCost}</p>}
          {so.tracking && <p className="text-xs text-muted">Shipped with {so.tracking.courier}, {so.tracking.trackingNumber}</p>}
          <details className="mt-1 text-xs text-muted"><summary className="cursor-pointer">History</summary><ul className="mt-1 space-y-0.5">{so.events.map((e, i) => <li key={i}>{e.type}{e.note ? `: ${e.note}` : ""} · {e.at ? new Date(e.at).toLocaleString() : ""}</li>)}</ul></details>
          <FulfilmentActions so={so} suppliers={suppliers} />
        </div>
      ))}
    </section>
  );
}
