import { withAdmin } from "@/lib/auth/admin-api";
import { categoryInputSchema } from "@/lib/validation/product";
import { createCategory } from "@/services/admin/categories";

export function POST(req: Request) {
  return withAdmin(req, async (s) => {
    const input = categoryInputSchema.parse(await req.json().catch(() => null));
    return Response.json(await createCategory(input, s.uid), { status: 201 });
  });
}
