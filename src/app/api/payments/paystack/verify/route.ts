import { errorResponse } from "@/lib/auth/admin-api";
import { getSession, unauthorized } from "@/lib/auth/server";
import { adminDb } from "@/lib/firebase/admin";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { verifySchema } from "@/lib/validation/checkout";
import { finalizeByReference } from "@/services/checkout/finalize";

/** Re-checks a payment with Paystack. The result comes from Paystack, never from the caller. */
export const maxDuration = 30; // Vercel: payment calls may wait on Paystack

export async function POST(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const s = await getSession();
  if (!s) return unauthorized();
  try {
    const { reference } = verifySchema.parse(await req.json().catch(() => null));
    const found = await adminDb().collection("orders").where("paymentReference", "==", reference).limit(1).get();
    const owner = found.docs[0]?.data().customerId;
    if (!found.docs[0] || (owner !== s.uid && s.role !== "admin")) return Response.json({ error: "Not found" }, { status: 404 });
    return Response.json(await finalizeByReference(reference));
  } catch (err) {
    return errorResponse(err);
  }
}
