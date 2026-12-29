export type RangeKey = "today" | "yesterday" | "7d" | "30d" | "90d" | "custom";
export interface DateRange {
  key: RangeKey;
  from: Date; // inclusive, UTC
  to: Date; // exclusive, UTC
  days: number;
}

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const parseDay = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? new Date(`${s}T00:00:00.000Z`) : null);

/** Dashboard date filters. All boundaries are UTC days. Invalid input falls back to the last 30 days. */
export function resolveRange(key: string | undefined, from?: string, to?: string, now = new Date()): DateRange {
  const today = startOfDay(now);
  const make = (k: RangeKey, f: Date, t: Date): DateRange => ({ key: k, from: f, to: t, days: Math.round((t.getTime() - f.getTime()) / DAY) });
  const tomorrow = new Date(today.getTime() + DAY);

  switch (key) {
    case "today": return make("today", today, tomorrow);
    case "yesterday": return make("yesterday", new Date(today.getTime() - DAY), today);
    case "7d": return make("7d", new Date(today.getTime() - 6 * DAY), tomorrow);
    case "90d": return make("90d", new Date(today.getTime() - 89 * DAY), tomorrow);
    case "custom": {
      let a = parseDay(from);
      let b = parseDay(to);
      if (a && b) {
        if (a > b) [a, b] = [b, a];
        const end = new Date(b.getTime() + DAY);
        if ((end.getTime() - a.getTime()) / DAY <= 366) return make("custom", a, end);
      }
      break;
    }
  }
  return make("30d", new Date(today.getTime() - 29 * DAY), tomorrow);
}

export const dayKey = (d: Date) => d.toISOString().slice(0, 10);
