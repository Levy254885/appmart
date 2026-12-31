import { withUser } from "@/lib/auth/user-api";
import { deleteImage } from "@/lib/cloudinary/server";
import { ApiError } from "@/lib/utils/errors";

/** Removes a photo the customer uploaded but did not submit. Only their own folder can be touched. */
export function DELETE(req: Request) {
  return withUser(req, async (s) => {
    const id = new URL(req.url).searchParams.get("publicId") ?? "";
    if (!id.startsWith(`reviews/${s.uid}/`) || !/^[A-Za-z0-9_\-/]+$/.test(id) || id.length > 200) throw new ApiError(400, "Invalid photo");
    await deleteImage(id);
    return Response.json({ ok: true });
  });
}
