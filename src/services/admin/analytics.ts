import "server-only";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import type { DateRange } from "@/lib/utils/date-range";
import { getCategories } from "@/services/catalog";

const CAP = 5000;
const PAID = new Set(["paid", "partially_refunded"]);
export interface Money { currency: string; amount: number }
export interface AnalyticsData {
  range: DateRange; truncated: boolean;
  totals: Array<{ currency: string; orders: number; revenue: number; aov: number; discounts: number }>;
  primaryCurrency: string | null;
  topProducts: Array<{ productId: string; name: string; units: number; revenue: number }>;
  byCategory: Array<{ name: string; units: number; revenue: number }>;
  byCountry: Array<{ country: string; orders: number; revenue: number }>;
  byChannel: Array<{ channel: string; orders: number }>;
  couponOrders: number; referralOrders: number; affiliateOrders: number;
  customers: { buyers: number; repeat: number };
  statusCounts: Array<{ status: string; count: number }>;
}

/** Everything is computed from real orders in the period. Revenue is net of refunds and excludes unpaid orders. */
export async function getAnalytics(range: DateRange): Promise<AnalyticsData> {
  const db = adminDb();
  const snap = await db.collection("orders").where("createdAt", ">=", Timestamp.fromDate(range.from)).where("createdAt", "<", Timestamp.fromDate(range.to)).orderBy("createdAt").limit(CAP).get();
  const all = snap.docs.map((d) => d.data());
  const paid = all.filter((o) => PAID.has(o.paymentStatus));
  const net = (o: FirebaseFirestore.DocumentData) => Number(o.total ?? 0) - Number(o.refundedTotal ?? 0);

  const cur = new Map<string, { orders: number; revenue: number; discounts: number }>();
  for (const o of paid) { const c = cur.get(o.currency) ?? { orders: 0, revenue: 0, discounts: 0 }; c.orders++; c.revenue += net(o); c.discounts += Number(o.discount ?? 0); cur.set(o.currency, c); }
  const totals = Array.from(cur, ([currency, c]) => ({ currency, orders: c.orders, revenue: Math.round(c.revenue * 100) / 100, aov: c.orders ? Math.round((c.revenue / c.orders) * 100) / 100 : 0, discounts: Math.round(c.discounts * 100) / 100 })).sort((a, b) => b.revenue - a.revenue);
  const primary = totals[0]?.currency ?? null;
  const main = paid.filter((o) => o.currency === primary);

  const prod = new Map<string, { name: string; units: number; revenue: number }>();
  for (const o of main) for (const i of (o.items ?? []) as Array<{ productId: string; name: string; qty: number; lineTotal: number }>) {
    const p = prod.get(i.productId) ?? { name: i.name, units: 0, revenue: 0 };
    p.units += i.qty; p.revenue += i.lineTotal; prod.set(i.productId, p);
  }
  const topProducts = Array.from(prod, ([productId, p]) => ({ productId, ...p, revenue: Math.round(p.revenue * 100) / 100 })).sort((a, b) => b.revenue - a.revenue).slice(0, 10);

  // Category per product comes from the product itself (orders only snapshot what was bought).
  const ids = Array.from(prod.keys()).slice(0, 600);
  const catOf = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 300) {
    const docs = await db.getAll(...ids.slice(i, i + 300).map((id) => db.collection("products").doc(id)));
    for (const d of docs) if (d.exists) catOf.set(d.id, String(d.data()!.categoryId ?? ""));
  }
  const names = new Map((await getCategories()).map((c) => [c.id, c.name]));
  const cat = new Map<string, { units: number; revenue: number }>();
  for (const [pid, p] of prod) { const n = names.get(catOf.get(pid) ?? "") ?? "Uncategorised"; const c = cat.get(n) ?? { units: 0, revenue: 0 }; c.units += p.units; c.revenue += p.revenue; cat.set(n, c); }

  const ctry = new Map<string, { orders: number; revenue: number }>();
  const chan = new Map<string, number>();
  for (const o of main) {
    const k = String(o.shipping?.country ?? "?"); const c = ctry.get(k) ?? { orders: 0, revenue: 0 }; c.orders++; c.revenue += net(o); ctry.set(k, c);
    const ch = String(o.paymentChannel ?? o.paymentMethod ?? "unknown"); chan.set(ch, (chan.get(ch) ?? 0) + 1);
  }
  const per = new Map<string, number>();
  for (const o of paid) per.set(o.customerId, (per.get(o.customerId) ?? 0) + 1);
  const status = new Map<string, number>();
  for (const o of all) status.set(o.status, (status.get(o.status) ?? 0) + 1);

  return {
    range, truncated: all.length >= CAP, totals, primaryCurrency: primary, topProducts,
    byCategory: Array.from(cat, ([name, c]) => ({ name, units: c.units, revenue: Math.round(c.revenue * 100) / 100 })).sort((a, b) => b.revenue - a.revenue),
    byCountry: Array.from(ctry, ([country, c]) => ({ country, orders: c.orders, revenue: Math.round(c.revenue * 100) / 100 })).sort((a, b) => b.revenue - a.revenue),
    byChannel: Array.from(chan, ([channel, orders]) => ({ channel, orders })).sort((a, b) => b.orders - a.orders),
    couponOrders: paid.filter((o) => o.couponCode).length, referralOrders: paid.filter((o) => o.referral).length, affiliateOrders: paid.filter((o) => o.affiliate).length,
    customers: { buyers: per.size, repeat: Array.from(per.values()).filter((n) => n > 1).length },
    statusCounts: Array.from(status, ([s, count]) => ({ status: s, count })).sort((a, b) => b.count - a.count),
  };
}
