import { SupplierManager } from "@/components/admin/SupplierManager";
import Link from "next/link";
import { supplierStats } from "@/services/admin/fulfilment";
import { listSuppliers } from "@/services/admin/suppliers";

export const metadata = { title: "Suppliers" };

export default async function Page() {
  const [suppliers, stats] = await Promise.all([listSuppliers(), supplierStats()]);
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Suppliers</h1>
      <SupplierManager suppliers={suppliers} />
      <section className="rounded-card bg-white p-4">
        <h2 className="mb-2 text-sm font-bold">Performance</h2>
        {stats.size === 0 ? <p className="text-sm text-muted">No supplier orders yet. Figures appear once paid orders are assigned to suppliers.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b text-xs text-muted"><tr><th className="py-2 font-medium">Supplier</th><th className="py-2 font-medium">Orders</th><th className="py-2 font-medium">Unavailable</th><th className="py-2 font-medium">Avg. time to confirm</th><th className="py-2 font-medium">Avg. confirm to dispatch</th></tr></thead>
            <tbody>{suppliers.filter((s) => stats.has(s.id)).map((s) => { const x = stats.get(s.id)!; return (
              <tr key={s.id} className="border-b last:border-0"><td className="py-2"><Link href={`/admin/fulfilment?supplier=${s.id}`} className="text-brand hover:underline">{s.name}</Link></td><td>{x.orders}</td><td className={x.unavailable ? "text-danger" : ""}>{x.unavailable}</td><td>{x.avgConfirmHours === null ? "-" : `${x.avgConfirmHours} h`}</td><td>{x.avgDispatchHours === null ? "-" : `${x.avgDispatchHours} h`}</td></tr>); })}</tbody></table></div>
        )}
      </section>
      <p className="text-xs text-muted">Product-to-supplier mapping and buying prices are set on each product. Click a supplier in the performance table to see its supplier orders.</p>
    </div>
  );
}
