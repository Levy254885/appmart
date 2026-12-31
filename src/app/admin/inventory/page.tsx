import Link from "next/link";
import { InventoryTable } from "@/components/admin/InventoryTable";
import { listStockRows, recentMovements } from "@/services/admin/inventory";

export const metadata = { title: "Inventory" };

export default async function Page({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter } = await searchParams;
  const [all, moves] = await Promise.all([listStockRows(), recentMovements()]);
  const rows = filter === "low" ? all.filter((r) => r.stock <= r.threshold) : filter === "out" ? all.filter((r) => r.stock === 0) : all;
  const tab = (href: string, label: string, on: boolean) => (
    <Link href={href} className={`rounded-full px-3 py-1.5 text-sm ${on ? "bg-brand text-white" : "bg-white"}`}>{label}</Link>
  );
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Inventory</h1>
      <div className="flex gap-2">
        {tab("/admin/inventory", `All (${all.length})`, !filter)}
        {tab("/admin/inventory?filter=low", `Low stock (${all.filter((r) => r.stock <= r.threshold).length})`, filter === "low")}
        {tab("/admin/inventory?filter=out", `Out of stock (${all.filter((r) => r.stock === 0).length})`, filter === "out")}
      </div>
      {rows.length === 0 ? <p className="rounded-card bg-white p-8 text-center text-sm text-muted">Nothing to show.</p> : <InventoryTable rows={rows} />}
      <section className="rounded-card bg-white p-4">
        <h2 className="mb-2 text-sm font-bold">Recent stock changes</h2>
        {moves.length === 0 ? <p className="text-sm text-muted">No stock changes recorded yet.</p> : (
          <ul className="space-y-1 text-sm">
            {moves.map((m) => <li key={m.id} className="flex justify-between gap-3"><span>{m.before} → {m.after} <span className="text-muted">({m.reason.replace("_", " ")})</span></span><span className="text-xs text-muted">{m.createdAt ? new Date(m.createdAt).toLocaleString() : ""}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
