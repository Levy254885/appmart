import { withAdmin } from "@/lib/auth/admin-api";
import { productInputSchema } from "@/lib/validation/product";
import { createProduct } from "@/services/admin/products";

export function POST(req: Request) {
  return withAdmin(req, async (s) => {
    const input = productInputSchema.parse(await req.json().catch(() => null));
    return Response.json(await createProduct(input, s.uid), { status: 201 });
  });
}
