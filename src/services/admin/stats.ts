import "server-only";
import { Timestamp, type Query } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { dayKey, type DateRange } from "@/lib/utils/date-range";

/**
 * Dashboard numbers come straight from Firestore, never invented. Orders and payments are
 * written by checkout in Phase 5, so until then these are legitimately zero.
 * Contract for orders: createdAt, total (major units), currency, paymentStatus
 * ("pending" | "paid" | "failed" | "refunded"), status, orderNumber, customer.name.
 * Revenue counts orders whose paymentStatus is "paid" (refunded orders are excluded).
 */
export interface DashboardData {
  range: DateRange;
  orders: { total: number; paid: number; pending: number; truncated: boolean };
  revenue: Array<{ currency: string; amount: number }>;
  trend: { currency: string | null; days: Array<{ date: string; revenue: number; orders: number }> };
  customers: { total: number; newInRange: number };
  products: { active: number; lowStock: number; lowList: Array<{ id: string; name: string; stock: number; threshold: number }> };
  bestSellers: Array<{ id: string; name: string; salesCount: number }>;
  recentOrders: Array<{ id: string; orderNumber: string; customer: string; total: number; currency: string; paymentStatus: string; status: string; createdAt?: string }>;
  recentPayments: Array<{ id: string; reference: string; amount: number; currency: string; status: string; createdAt?: string }>;
  warnings: string[];
}

const ORDER_CAP = 5000;

export async function getDashboard(range: DateRange): Promise<DashboardData> {
  const db = adminDb();
  const warnings: string[] = [];
  const safe = async <T,>(label: string, fallback: T, fn: () => Promise<T>): Promise<T> => {
    try { return await fn(); } catch (e) {
      console.error(`[dashboard] ${label}:`, e instanceof Error ? e.message : e);
      warnings.push(`${label} could not be loaded`);
      return fallback;
    }
  };
  const from = Timestamp.fromDate(range.from);
  const to = Timestamp.fromDate(range.to);
  const inRange = (col: string): Query => db.collection(col).where("createdAt", ">=", from).where("createdAt", "<", to);

  const [orderDocs, custTotal, custNew, active, stockDocs, best, recent, payments] = await Promise.all([
    safe("Orders", [] as Array<{ total: number; currency: string; paymentStatus: string; createdAt?: string }>, async () => {
      const snap = await inRange("orders").orderBy("createdAt").select("total", "currency", "paymentStatus", "createdAt").limit(ORDER_CAP).get();
      return snap.docs.map((d) => ({ total: Number(d.get("total") ?? 0), currency: String(d.get("currency") ?? ""), paymentStatus: String(d.get("paymentStatus") ?? ""), createdAt: toIso(d.get("createdAt")) }));
    }),
    safe("Customers", 0, async () => (await db.collection("users").count().get()).data().count),
    safe("New customers", 0, async () => (await inRange("users").count().get()).data().count),
    safe("Products", 0, async () => (await db.collection("products").where("status", "==", "published").count().get()).data().count),
    safe("Stock levels", [] as DashboardData["products"]["lowList"], async () => {
      const snap = await db.collection("products").where("status", "==", "published").select("name", "stock", "lowStockThreshold").limit(5000).get();
      return snap.docs
        .map((d) => ({ id: d.id, name: String(d.get("name") ?? ""), stock: Number(d.get("stock") ?? 0), threshold: Number(d.get("lowStockThreshold") ?? 5) }))
        .filter((p) => p.stock <= p.threshold)
        .sort((a, b) => a.stock - b.stock);
    }),
    safe("Best sellers", [] as DashboardData["bestSellers"], async () => {
      const snap = await db.collection("products").where("salesCount", ">", 0).orderBy("salesCount", "desc").limit(30).get();
      return snap.docs.filter((d) => d.get("status") === "published").slice(0, 5).map((d) => ({ id: d.id, name: String(d.get("name") ?? ""), salesCount: Number(d.get("salesCount") ?? 0) }));
    }),
    safe("Recent orders", [] as DashboardData["recentOrders"], async () => {
      const snap = await db.collection("orders").orderBy("createdAt", "desc").limit(8).get();
      return snap.docs.map((d) => ({ id: d.id, orderNumber: String(d.get("orderNumber") ?? d.id), customer: String(d.get("customer.name") ?? ""), total: Number(d.get("total") ?? 0), currency: String(d.get("currency") ?? ""), paymentStatus: String(d.get("paymentStatus") ?? ""), status: String(d.get("status") ?? ""), createdAt: toIso(d.get("createdAt")) }));
    }),
    safe("Recent transactions", [] as DashboardData["recentPayments"], async () => {
      const snap = await db.collection("payments").orderBy("createdAt", "desc").limit(8).get();
      return snap.docs.map((d) => ({ id: d.id, reference: String(d.get("reference") ?? d.id), amount: Number(d.get("amount") ?? 0), currency: String(d.get("currency") ?? ""), status: String(d.get("status") ?? ""), createdAt: toIso(d.get("createdAt")) }));
    }),
  ]);

  const paidOrders = orderDocs.filter((o) => o.paymentStatus === "paid");
  const byCurrency = new Map<string, number>();
  for (const o of paidOrders) byCurrency.set(o.currency, (byCurrency.get(o.currency) ?? 0) + o.total);
  const revenue = Array.from(byCurrency, ([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })).sort((a, b) => b.amount - a.amount);

  // Trend is drawn for the currency with the most revenue so mixed currencies are never summed together.
  const trendCurrency = revenue[0]?.currency ?? null;
  const days = new Map<string, { date: string; revenue: number; orders: number }>();
  for (let t = range.from.getTime(); t < range.to.getTime(); t += 86_400_000) {
    const k = dayKey(new Date(t));
    days.set(k, { date: k, revenue: 0, orders: 0 });
  }
  for (const o of orderDocs) {
    const bucket = o.createdAt ? days.get(o.createdAt.slice(0, 10)) : undefined;
    if (!bucket) continue;
    bucket.orders += 1;
    if (o.paymentStatus === "paid" && o.currency === trendCurrency) bucket.revenue += o.total;
  }

  return {
    range,
    orders: { total: orderDocs.length, paid: paidOrders.length, pending: orderDocs.filter((o) => o.paymentStatus === "pending").length, truncated: orderDocs.length >= ORDER_CAP },
    revenue,
    trend: { currency: trendCurrency, days: Array.from(days.values()) },
    customers: { total: custTotal, newInRange: custNew },
    products: { active, lowStock: stockDocs.length, lowList: stockDocs.slice(0, 5) },
    bestSellers: best,
    recentOrders: recent,
    recentPayments: payments,
    warnings,
  };
}
