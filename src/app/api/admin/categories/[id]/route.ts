import { withAdmin } from "@/lib/auth/admin-api";
import { categoryInputSchema } from "@/lib/validation/product";
import { deleteCategory, updateCategory } from "@/services/admin/categories";

type Ctx = { params: Promise<{ id: string }> };

export function PUT(req: Request, { params }: Ctx) {
  return withAdmin(req, async (s) => {
    await updateCategory((await params).id, categoryInputSchema.parse(await req.json().catch(() => null)), s.uid);
    return Response.json({ ok: true });
  });
}

export function DELETE(req: Request, { params }: Ctx) {
  return withAdmin(req, async (s) => {
    await deleteCategory((await params).id, s.uid);
    return Response.json({ ok: true });
  });
}
