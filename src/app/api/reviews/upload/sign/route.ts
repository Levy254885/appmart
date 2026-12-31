import { withUser } from "@/lib/auth/user-api";
import { signUpload } from "@/lib/cloudinary/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { ApiError } from "@/lib/utils/errors";
import { getPublicSettings } from "@/services/settings";

/** Signed upload for review photos: only when enabled, only into the customer's own folder. */
export function POST(req: Request) {
  return withUser(req, async (s) => {
    if (!(await getPublicSettings()).reviewPhotos) throw new ApiError(400, "Review photos are not enabled.");
    if (!(await rateLimit(`review-upload:${s.uid}`, 15, 60 * 60_000))) throw new ApiError(429, "Too many uploads. Try again later.");
    return Response.json(signUpload(`reviews/${s.uid}`));
  });
}
