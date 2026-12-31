import { withAdmin } from "@/lib/auth/admin-api";
import { fulfilmentActionSchema } from "@/lib/validation/phase6";
import { applyFulfilmentAction } from "@/services/admin/fulfilment";

export function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withAdmin(req, async (s) => Response.json(await applyFulfilmentAction((await params).id, fulfilmentActionSchema.parse(await req.json().catch(() => null)), s.uid)));
}
