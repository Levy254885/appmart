import { errorResponse } from "@/lib/auth/admin-api";
import { getSession, unauthorized } from "@/lib/auth/server";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { addressSchema } from "@/lib/validation/phase6";
import { createAddress } from "@/services/addresses";

export async function POST(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const s = await getSession();
  if (!s) return unauthorized();
  try { return Response.json(await createAddress(s.uid, addressSchema.parse(await req.json().catch(() => null))), { status: 201 }); } catch (e) { return errorResponse(e); }
}
