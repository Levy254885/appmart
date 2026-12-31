import { withAdmin } from "@/lib/auth/admin-api";
import { settingsSchema } from "@/lib/validation/admin";
import { savePublicSettings } from "@/services/admin/settings";

export function PUT(req: Request) {
  return withAdmin(req, async (s) => {
    await savePublicSettings(settingsSchema.parse(await req.json().catch(() => null)), s.uid);
    return Response.json({ ok: true });
  });
}
