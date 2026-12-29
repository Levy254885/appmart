import Link from "next/link";
import { dayKey, type DateRange } from "@/lib/utils/date-range";

const presets = [["today", "Today"], ["yesterday", "Yesterday"], ["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"]] as const;

/** Server-rendered date filter shared by Analytics and Reports (UTC days). */
export function RangePicker({ base, range, extra = {} }: { base: string; range: DateRange; extra?: Record<string, string> }) {
  const q = new URLSearchParams(extra).toString();
  const last = dayKey(new Date(range.to.getTime() - 86_400_000));
  return (
    <div className="flex flex-wrap items-center gap-2">
      {presets.map(([k, l]) => <Link key={k} href={`${base}?range=${k}${q ? `&${q}` : ""}`} className={`rounded-full px-3 py-1.5 text-sm ${range.key === k ? "bg-brand text-white" : "bg-white"}`}>{l}</Link>)}
      <form className="flex items-center gap-1 text-sm" aria-label="Custom date range">
        <input type="hidden" name="range" value="custom" />
        {Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <input type="date" name="from" defaultValue={dayKey(range.from)} aria-label="From" className="h-9 rounded-card border bg-white px-2" />
        <span>to</span>
        <input type="date" name="to" defaultValue={last} aria-label="To" className="h-9 rounded-card border bg-white px-2" />
        <button className={`h-9 rounded-card px-3 font-semibold ${range.key === "custom" ? "bg-brand text-white" : "border bg-white"}`}>Apply</button>
      </form>
    </div>
  );
}
