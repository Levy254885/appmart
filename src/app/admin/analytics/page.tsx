import { RangePicker } from "@/components/admin/RangePicker";
import { dayKey, resolveRange } from "@/lib/utils/date-range";
import { formatPrice } from "@/lib/utils/format";
import { getAnalytics } from "@/services/admin/analytics";

export const metadata = { title: "Analytics" };

function Table({ title, head, rows }: { title: string; head: string[]; rows: Array<Array<React.ReactNode>> }) {
  return (
    <section className="rounded-card bg-white p-4">
      <h2 className="mb-2 text-sm font-bold">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted">No data in this period.</p> : (
        <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b text-xs text-muted"><tr>{head.map((h) => <th key={h} className="py-1.5 pr-3 font-medium">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i} className="border-b last:border-0">{r.map((c, k) => <td key={k} className="py-1.5 pr-3">{c}</td>)}</tr>)}</tbody></table></div>
      )}
    </section>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const range = resolveRange(sp.range, sp.from, sp.to);
  const d = await getAnalytics(range);
  const cur = d.primaryCurrency ?? "USD";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-lg font-bold">Analytics</h1><p className="text-xs text-muted">{dayKey(range.from)} to {dayKey(new Date(range.to.getTime() - 86_400_000))} (UTC days)</p></div>
      <RangePicker base="/admin/analytics" range={range} />
      {d.truncated && <p className="text-sm text-danger">This period has more than 5,000 orders; figures cover the first 5,000. Choose a shorter range.</p>}
      <Table title="Revenue by currency (paid orders, net of refunds)" head={["Currency", "Orders", "Revenue", "Average order", "Discounts given"]} rows={d.totals.map((t) => [t.currency, t.orders, formatPrice(t.revenue, t.currency), formatPrice(t.aov, t.currency), formatPrice(t.discounts, t.currency)])} />
      <div className="grid gap-3 lg:grid-cols-2">
        <Table title={`Top products (${cur})`} head={["Product", "Units", "Revenue"]} rows={d.topProducts.map((p) => [p.name, p.units, formatPrice(p.revenue, cur)])} />
        <Table title={`Sales by category (${cur})`} head={["Category", "Units", "Revenue"]} rows={d.byCategory.map((c) => [c.name, c.units, formatPrice(c.revenue, cur)])} />
        <Table title={`Sales by destination (${cur})`} head={["Country", "Orders", "Revenue"]} rows={d.byCountry.map((c) => [c.country, c.orders, formatPrice(c.revenue, cur)])} />
        <Table title="Payment channels" head={["Channel", "Orders"]} rows={d.byChannel.map((c) => [c.channel, c.orders])} />
        <Table title="Customers in this period" head={["Measure", "Count"]} rows={d.customers.buyers ? [["Customers who paid", d.customers.buyers], ["With 2 or more paid orders", d.customers.repeat]] : []} />
        <Table title="Promotions and attribution (paid orders)" head={["Measure", "Orders"]} rows={d.totals.length ? [["Used a coupon", d.couponOrders], ["Used a referral code", d.referralOrders], ["Came through an affiliate", d.affiliateOrders]] : []} />
        <Table title="Order status (all orders created)" head={["Status", "Orders"]} rows={d.statusCounts.map((s) => [s.status.replace(/_/g, " "), s.count])} />
      </div>
      <p className="text-xs text-muted">Website visits and conversion rates come from Google Analytics (if enabled), not from this page.</p>
    </div>
  );
}
