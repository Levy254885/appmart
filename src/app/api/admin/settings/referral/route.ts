import { withAdmin } from "@/lib/auth/admin-api";
import { referralConfigSchema } from "@/lib/validation/phase8";
import { saveReferralConfig } from "@/services/referral";

export function PUT(req: Request) {
  return withAdmin(req, async (s) => {
    await saveReferralConfig(referralConfigSchema.parse(await req.json().catch(() => null)), s.uid);
    return Response.json({ ok: true });
  });
}
