import { withAdmin } from "@/lib/auth/admin-api";
import { paymentConfigSchema } from "@/lib/validation/checkout";
import { savePaymentConfig } from "@/services/admin/shipping";

export function PUT(req: Request) {
  return withAdmin(req, async (s) => {
    await savePaymentConfig(paymentConfigSchema.parse(await req.json().catch(() => null)), s.uid);
    return Response.json({ ok: true });
  });
}
