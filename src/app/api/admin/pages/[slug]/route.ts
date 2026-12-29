import { z } from "zod";
import { withAdmin } from "@/lib/auth/admin-api";
import { savePage } from "@/services/pages";

const schema = z.object({ title: z.string().trim().min(2).max(100), body: z.string().max(20_000), published: z.boolean() }).strict();

export function PUT(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withAdmin(req, async (s) => {
    await savePage((await params).slug, schema.parse(await req.json().catch(() => null)), s.uid);
    return Response.json({ ok: true });
  });
}
