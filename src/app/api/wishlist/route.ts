import { z } from "zod";
import { getSession, unauthorized } from "@/lib/auth/server";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { addToWishlist, getWishlistIds, removeFromWishlist } from "@/services/wishlist";

const idSchema = z.string().trim().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/);

export async function GET() {
  const s = await getSession();
  if (!s) return unauthorized();
  return Response.json({ productIds: await getWishlistIds(s.uid) });
}

export async function PUT(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const s = await getSession();
  if (!s) return unauthorized();
  const parsed = z.object({ productId: idSchema }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid product" }, { status: 400 });

  const result = await addToWishlist(s.uid, parsed.data.productId);
  if (result === "not_found") return Response.json({ error: "Product not found" }, { status: 404 });
  if (result === "full") return Response.json({ error: "Wishlist is full" }, { status: 409 });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const s = await getSession();
  if (!s) return unauthorized();
  const parsed = idSchema.safeParse(new URL(req.url).searchParams.get("productId"));
  if (!parsed.success) return Response.json({ error: "Invalid product" }, { status: 400 });
  await removeFromWishlist(s.uid, parsed.data);
  return Response.json({ ok: true });
}
