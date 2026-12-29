import { errorResponse } from "@/lib/auth/admin-api";
import { getSession, unauthorized } from "@/lib/auth/server";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { addressSchema } from "@/lib/validation/phase6";
import { deleteAddress, updateAddress } from "@/services/addresses";

type Ctx = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const s = await getSession();
  if (!s) return unauthorized();
  try { await updateAddress(s.uid, (await params).id, addressSchema.parse(await req.json().catch(() => null))); return Response.json({ ok: true }); } catch (e) { return errorResponse(e); }
}

export async function DELETE(req: Request, { params }: Ctx) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const s = await getSession();
  if (!s) return unauthorized();
  try { await deleteAddress(s.uid, (await params).id); return Response.json({ ok: true }); } catch (e) { return errorResponse(e); }
}
