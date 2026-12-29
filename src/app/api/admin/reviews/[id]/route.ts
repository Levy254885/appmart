import { withAdmin } from "@/lib/auth/admin-api";
import { reviewStatusSchema } from "@/lib/validation/phase6";
import { setReviewStatus } from "@/services/reviews";

export function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withAdmin(req, async (s) => {
    await setReviewStatus((await params).id, reviewStatusSchema.parse(await req.json().catch(() => null)).status, s.uid);
    return Response.json({ ok: true });
  });
}
