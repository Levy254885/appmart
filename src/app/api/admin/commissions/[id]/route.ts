import { withAdmin } from "@/lib/auth/admin-api";
import { commissionStatusSchema } from "@/lib/validation/phase8";
import { setCommissionStatus } from "@/services/admin/affiliates";

export function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withAdmin(req, async (s) => {
    await setCommissionStatus((await params).id, commissionStatusSchema.parse(await req.json().catch(() => null)).status, s.uid);
    return Response.json({ ok: true });
  });
}
