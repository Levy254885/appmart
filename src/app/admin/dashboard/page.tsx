import Link from "next/link";
import { DailyBars } from "@/components/admin/DailyBars";
import { dayKey, resolveRange } from "@/lib/utils/date-range";
import { formatPrice } from "@/lib/utils/format";
import { getDashboard } from "@/services/admin/stats";

export const metadata = { title: "Admin overview" };

const presets = [["today", "Today"], ["yesterday", "Yesterday"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["90d", "Last 90 days"]] as const;

function Kpi({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-card bg-white p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const range = resolveRange(sp.range, sp.from, sp.to);
  const d = await getDashboard(range);
  const lastDay = dayKey(new Date(range.to.getTime() - 86_400_000));
  const revTotal = d.revenue.length ? d.revenue.map((r) => formatPrice(r.amount, r.currency)).join(" + ") : "0";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold">Overview</h1>
        <p className="text-xs text-muted">{dayKey(range.from)} to {lastDay} (UTC days)</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {presets.map(([k, label]) => (
          <Link key={k} href={`/admin/dashboard?range=${k}`} className={`rounded-full px-3 py-1.5 text-sm ${range.key === k ? "bg-brand text-white" : "bg-white"}`}>{label}</Link>
        ))}
        <form className="flex items-center gap-1 text-sm" aria-label="Custom date range">
          <input type="hidden" name="range" value="custom" />
          <input type="date" name="from" defaultValue={dayKey(range.from)} aria-label="From" className="h-9 rounded-card border bg-white px-2" />
          <span>to</span>
          <input type="date" name="to" defaultValue={lastDay} aria-label="To" className="h-9 rounded-card border bg-white px-2" />
          <button className={`h-9 rounded-card px-3 font-semibold ${range.key === "custom" ? "bg-brand text-white" : "border bg-white"}`}>Apply</button>
        </form>
      </div>

      {d.warnings.length > 0 && <p role="alert" className="rounded-card border border-danger bg-white p-3 text-sm text-danger">Some figures are missing: {d.warnings.join(", ")}. Check the server logs.</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Revenue (paid orders)" value={revTotal} />
        <Kpi label="Orders" value={d.orders.total} sub={d.orders.truncated ? "Capped at 5,000 for this period" : undefined} />
        <Kpi label="Paid orders" value={d.orders.paid} />
        <Kpi label="Pending payment" value={d.orders.pending} />
        <Kpi label="Customers" value={d.customers.total} sub={`${d.customers.newInRange} new in period`} />
        <Kpi label="Active products" value={d.products.active} />
        <Kpi label="Low-stock items" value={d.products.lowStock} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <DailyBars title={`Sales${d.trend.currency ? ` (${d.trend.currency})` : ""}`} values={d.trend.days.map((x) => x.revenue)} start={dayKey(range.from)} end={lastDay} total={revTotal} />
        <DailyBars title="Orders" values={d.trend.days.map((x) => x.orders)} start={dayKey(range.from)} end={lastDay} total={`${d.orders.total} orders`} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-card bg-white p-4">
          <h2 className="mb-2 text-sm font-bold">Recent orders</h2>
          {d.recentOrders.length === 0 ? <p className="text-sm text-muted">No orders yet.</p> : (
            <ul className="divide-y text-sm">{d.recentOrders.map((o) => (
              <li key={o.id} className="flex justify-between gap-3 py-1.5"><span><span className="font-medium">{o.orderNumber}</span> <span className="text-muted">{o.customer}</span></span><span>{formatPrice(o.total, o.currency || "USD")} <span className="text-xs text-muted">{o.paymentStatus}</span></span></li>
            ))}</ul>
          )}
        </section>
        <section className="rounded-card bg-white p-4">
          <h2 className="mb-2 text-sm font-bold">Recent transactions</h2>
          {d.recentPayments.length === 0 ? <p className="text-sm text-muted">No transactions yet.</p> : (
            <ul className="divide-y text-sm">{d.recentPayments.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-1.5"><span className="truncate font-mono text-xs">{p.reference}</span><span>{formatPrice(p.amount, p.currency || "USD")} <span className="text-xs text-muted">{p.status}</span></span></li>
            ))}</ul>
          )}
        </section>
        <section className="rounded-card bg-white p-4">
          <h2 className="mb-2 text-sm font-bold">Best-selling products</h2>
          {d.bestSellers.length === 0 ? <p className="text-sm text-muted">No sales recorded yet.</p> : (
            <ol className="space-y-1 text-sm">{d.bestSellers.map((p) => <li key={p.id} className="flex justify-between"><Link href={`/admin/products/${p.id}`} className="hover:text-brand">{p.name}</Link><span className="text-muted">{p.salesCount} sold</span></li>)}</ol>
          )}
        </section>
        <section className="rounded-card bg-white p-4">
          <h2 className="mb-2 flex justify-between text-sm font-bold"><span>Low stock</span><Link href="/admin/inventory?filter=low" className="text-xs font-semibold text-brand">View all</Link></h2>
          {d.products.lowList.length === 0 ? <p className="text-sm text-muted">Nothing is running low.</p> : (
            <ul className="space-y-1 text-sm">{d.products.lowList.map((p) => <li key={p.id} className="flex justify-between"><Link href={`/admin/products/${p.id}`} className="hover:text-brand">{p.name}</Link><span className={p.stock === 0 ? "font-semibold text-danger" : "text-brand"}>{p.stock} left</span></li>)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}
