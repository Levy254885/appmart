import { withAdmin } from "@/lib/auth/admin-api";
import { stockSchema } from "@/lib/validation/admin";
import { setStock } from "@/services/admin/inventory";

export function POST(req: Request) {
  return withAdmin(req, async (s) => {
    await setStock(stockSchema.parse(await req.json().catch(() => null)), s.uid);
    return Response.json({ ok: true });
  });
}
