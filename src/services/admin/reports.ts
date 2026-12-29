import "server-only";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import type { DateRange } from "@/lib/utils/date-range";
import { toCsv } from "@/lib/utils/csv";
import { ordersCsv } from "@/services/admin/orders";
import { supplierStats } from "@/services/admin/fulfilment";
import { toOrderView } from "@/services/orders";

export const REPORT_KINDS = ["orders", "payments", "products-sold", "inventory", "customers", "commissions", "suppliers"] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
const LIMIT = 10_000;

const inRange = (col: string, r: DateRange) => adminDb().collection(col).where("createdAt", ">=", Timestamp.fromDate(r.from)).where("createdAt", "<", Timestamp.fromDate(r.to)).orderBy("createdAt").limit(LIMIT);

export async function buildReport(kind: ReportKind, r: DateRange): Promise<string> {
  const db = adminDb();
  switch (kind) {
    case "orders": return ordersCsv((await inRange("orders", r).get()).docs.map((d) => toOrderView(d.id, d.data())));
    case "payments": {
      const s = await inRange("payments", r).get();
      return toCsv([["Reference", "Order", "Status", "Amount", "Currency", "Channel", "Date"], ...s.docs.map((d) => { const x = d.data(); return [d.id, x.orderNumber, x.status, x.amount, x.currency, x.channel, toIso(x.createdAt)]; })]);
    }
    case "products-sold": {
      const s = await inRange("orders", r).get();
      const m = new Map<string, { name: string; sku: string; currency: string; units: number; revenue: number }>();
      for (const d of s.docs) { const o = d.data(); if (!["paid", "partially_refunded"].includes(o.paymentStatus)) continue;
        for (const i of (o.items ?? []) as Array<{ productId: string; name: string; sku: string; qty: number; lineTotal: number }>) { const k = `${i.productId}|${o.currency}`; const p = m.get(k) ?? { name: i.name, sku: i.sku, currency: o.currency, units: 0, revenue: 0 }; p.units += i.qty; p.revenue += i.lineTotal; m.set(k, p); } }
      return toCsv([["Product", "SKU", "Currency", "Units", "Revenue"], ...Array.from(m.values()).sort((a, b) => b.revenue - a.revenue).map((p) => [p.name, p.sku, p.currency, p.units, Math.round(p.revenue * 100) / 100])]);
    }
    case "inventory": {
      const s = await db.collection("products").limit(LIMIT).get();
      return toCsv([["Name", "SKU", "Status", "Stock", "Low-stock threshold", "Buying price", "Selling price", "Currency", "Stock value at cost", "Stock value at retail"],
        ...s.docs.map((d) => { const x = d.data(); const st = Number(x.stock ?? 0); return [x.name, x.sku, x.status, st, x.lowStockThreshold, x.buyingPrice, x.sellingPrice, x.currency, Math.round(st * Number(x.buyingPrice ?? 0) * 100) / 100, Math.round(st * Number(x.sellingPrice ?? 0) * 100) / 100]; })]);
    }
    case "customers": {
      const s = await db.collection("users").orderBy("createdAt", "desc").limit(LIMIT).get();
      return toCsv([["Name", "Email", "Phone", "Country", "Role", "Joined"], ...s.docs.map((d) => { const x = d.data(); return [x.name, x.email, x.phone, x.country, x.role, toIso(x.createdAt)]; })]);
    }
    case "commissions": {
      const s = await inRange("affiliate_commissions", r).get();
      return toCsv([["Affiliate", "Order", "Base", "Percent", "Amount", "Currency", "Status", "Date"], ...s.docs.map((d) => { const x = d.data(); return [x.affiliateCode, x.orderNumber, x.base, x.percent, x.amount, x.currency, x.status, toIso(x.createdAt)]; })]);
    }
    case "suppliers": {
      const [sup, stats] = await Promise.all([db.collection("suppliers").limit(1000).get(), supplierStats()]);
      return toCsv([["Supplier", "Country", "Status", "Orders", "Unavailable", "Avg hours to confirm", "Avg hours confirm to dispatch"], ...sup.docs.map((d) => { const x = d.data(); const s = stats.get(d.id); return [x.name, x.country, x.status, s?.orders ?? 0, s?.unavailable ?? 0, s?.avgConfirmHours ?? "", s?.avgDispatchHours ?? ""]; })]);
    }
  }
}
