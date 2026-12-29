import { after } from "next/server";
import { maybeSweepExpired } from "@/services/checkout/expire";
import { errorResponse } from "@/lib/auth/admin-api";
import { getSession, unauthorized } from "@/lib/auth/server";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { ApiError } from "@/lib/utils/errors";
import { checkoutSchema } from "@/lib/validation/checkout";
import { createOrder } from "@/services/checkout/create-order";

/** Creates the order (stock reserved, status pending_payment) and starts the Paystack transaction. */
export const maxDuration = 30; // Vercel: payment calls may wait on Paystack

export async function POST(req: Request) {
  after(maybeSweepExpired); // frees expired reservations after responding
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const s = await getSession();
  if (!s) return unauthorized();
  if (!await rateLimit(`checkout:${s.uid}`, 10, 60_000) || !await rateLimit(`checkout-ip:${clientIp(req)}`, 30, 60_000)) {
    return Response.json({ error: "Too many attempts. Wait a minute and try again." }, { status: 429 });
  }
  try {
    if (!s.email) throw new ApiError(400, "Your account needs an email address to pay.");
    const input = checkoutSchema.parse(await req.json().catch(() => null));
    return Response.json(await createOrder(input, { uid: s.uid, email: s.email }), { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
