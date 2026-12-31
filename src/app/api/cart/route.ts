import { z } from "zod";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { getSession, unauthorized } from "@/lib/auth/server";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { cartItemsSchema } from "@/lib/validation/checkout";

export async function GET() {
  const s = await getSession();
  if (!s) return unauthorized();
  const d = (await adminDb().collection("carts").doc(s.uid).get()).data();
  return Response.json({ items: Array.isArray(d?.items) ? d.items : [] });
}

// The server cart stores only ids and quantities. Prices are always recomputed from Firestore.
export async function PUT(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const s = await getSession();
  if (!s) return unauthorized();
  const parsed = z.object({ items: cartItemsSchema }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid cart" }, { status: 400 });
  await adminDb().collection("carts").doc(s.uid).set({ items: parsed.data.items, updatedAt: FieldValue.serverTimestamp() });
  return Response.json({ ok: true });
}
