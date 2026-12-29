import { z } from "zod";
import { withAdmin } from "@/lib/auth/admin-api";
import { signUpload } from "@/lib/cloudinary/server";

const body = z.object({ folder: z.enum(["products", "banners", "categories"]) });

export function POST(req: Request) {
  return withAdmin(req, async () => {
    const { folder } = body.parse(await req.json().catch(() => null));
    return Response.json(signUpload(folder));
  });
}
