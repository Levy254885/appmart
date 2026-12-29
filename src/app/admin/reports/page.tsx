import { RangePicker } from "@/components/admin/RangePicker";
import { dayKey, resolveRange } from "@/lib/utils/date-range";

export const metadata = { title: "Reports" };

const REPORTS = [
  ["orders", "Orders", "Every order in the period with totals, status and tracking.", true],
  ["payments", "Payments", "Confirmed and mismatched Paystack transactions.", true],
  ["products-sold", "Products sold", "Units and revenue per product from paid orders.", true],
  ["commissions", "Affiliate commissions", "Commissions earned in the period, with status.", true],
  ["inventory", "Inventory valuation", "Current stock with value at cost and at retail.", false],
  ["customers", "Customers", "All accounts, newest first.", false],
  ["suppliers", "Supplier performance", "Orders, unavailable items and response times.", false],
] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const range = resolveRange(sp.range, sp.from, sp.to);
  const qs = `range=${range.key}${range.key === "custom" ? `&from=${dayKey(range.from)}&to=${dayKey(new Date(range.to.getTime() - 86_400_000))}` : ""}`;
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">Reports</h1>
      <RangePicker base="/admin/reports" range={range} />
      <ul className="grid gap-3 sm:grid-cols-2">
        {REPORTS.map(([kind, title, desc, ranged]) => (
          <li key={kind} className="flex items-start justify-between gap-3 rounded-card bg-white p-4 text-sm">
            <div><b>{title}</b><p className="mt-0.5 text-xs text-muted">{desc}{ranged ? ` Period: ${dayKey(range.from)} to ${dayKey(new Date(range.to.getTime() - 86_400_000))}.` : " Not limited by date."}</p></div>
            <a href={`/api/admin/reports/${kind}?${qs}`} className="shrink-0 rounded-card bg-brand px-3 py-2 font-semibold text-white hover:bg-brand-dark">Download CSV</a>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">CSV files open in Excel or Google Sheets. Cells starting with = + - or @ are neutralised so spreadsheets cannot run them. Reports cover up to 10,000 rows.</p>
    </div>
  );
}
