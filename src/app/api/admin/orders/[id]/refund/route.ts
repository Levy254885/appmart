import { withAdmin } from "@/lib/auth/admin-api";
import { refundSchema } from "@/lib/validation/checkout";
import { refundOrder } from "@/services/checkout/refunds";

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withAdmin(req, async (s) => Response.json(await refundOrder((await params).id, refundSchema.parse(await req.json().catch(() => null)), s.uid), { status: 202 }));
}
