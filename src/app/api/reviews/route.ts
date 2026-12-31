import { errorResponse } from "@/lib/auth/admin-api";
import { getSession, unauthorized } from "@/lib/auth/server";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { rateLimit } from "@/lib/security/rate-limit";
import { reviewSchema } from "@/lib/validation/phase6";
import { createReview } from "@/services/reviews";

export async function POST(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const s = await getSession();
  if (!s) return unauthorized();
  if (!await rateLimit(`review:${s.uid}`, 20, 60 * 60_000)) return Response.json({ error: "Too many reviews. Try again later." }, { status: 429 });
  try {
    await createReview(s.uid, reviewSchema.parse(await req.json().catch(() => null)));
    return Response.json({ ok: true }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
