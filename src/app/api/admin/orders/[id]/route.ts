import { withAdmin } from "@/lib/auth/admin-api";
import { orderUpdateSchema } from "@/lib/validation/checkout";
import { updateOrder } from "@/services/admin/orders";

export function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withAdmin(req, async (s) => {
    await updateOrder((await params).id, orderUpdateSchema.parse(await req.json().catch(() => null)), s.uid);
    return Response.json({ ok: true });
  });
}
