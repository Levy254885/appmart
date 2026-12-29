import { z } from "zod";
import { withAdmin } from "@/lib/auth/admin-api";
import { deleteImage } from "@/lib/cloudinary/server";

const publicId = z.string().regex(/^(products|banners|categories)\/[A-Za-z0-9_\-/]+$/).max(200);

/** Removes an upload that was never saved to a document (e.g. admin removed it before saving). */
export function DELETE(req: Request) {
  return withAdmin(req, async () => {
    const id = publicId.parse(new URL(req.url).searchParams.get("publicId"));
    await deleteImage(id);
    return Response.json({ ok: true });
  });
}
