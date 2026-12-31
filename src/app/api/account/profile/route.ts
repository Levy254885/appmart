import { z } from "zod";
import { getSession, unauthorized } from "@/lib/auth/server";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { updateCustomerProfile } from "@/services/users";

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);

const body = z
  .object({
    name: z.string().trim().min(1).max(80),
    phone: z.preprocess(blank, z.string().trim().regex(/^\+?[0-9 ()-]{6,20}$/).optional()),
    country: z.preprocess(blank, z.string().trim().toUpperCase().length(2).optional()),
    currency: z.preprocess(blank, z.string().trim().toUpperCase().length(3).optional()),
    whatsappOptIn: z.boolean().default(false),
  })
  .strict();

export async function PATCH(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const session = await getSession();
  if (!session) return unauthorized();

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Check the highlighted fields" }, { status: 400 });

  await updateCustomerProfile(session.uid, parsed.data);
  return Response.json({ ok: true });
}
