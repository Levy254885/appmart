import { withAdmin } from "@/lib/auth/admin-api";
import { listOrders, ordersCsv } from "@/services/admin/orders";

export function GET(req: Request) {
  return withAdmin(req, async () => {
    const sp = new URL(req.url).searchParams;
    const orders = await listOrders({ q: sp.get("q") ?? undefined, status: sp.get("status") ?? undefined, payment: sp.get("payment") ?? undefined });
    return new Response(ordersCsv(orders), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="orders-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
  });
}
