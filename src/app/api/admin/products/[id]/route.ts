import { withAdmin } from "@/lib/auth/admin-api";
import { productInputSchema } from "@/lib/validation/product";
import { deleteProduct, updateProduct } from "@/services/admin/products";

type Ctx = { params: Promise<{ id: string }> };

export function PUT(req: Request, { params }: Ctx) {
  return withAdmin(req, async (s) => {
    const input = productInputSchema.parse(await req.json().catch(() => null));
    await updateProduct((await params).id, input, s.uid);
    return Response.json({ ok: true });
  });
}

export function DELETE(req: Request, { params }: Ctx) {
  return withAdmin(req, async (s) => {
    await deleteProduct((await params).id, s.uid);
    return Response.json({ ok: true });
  });
}
