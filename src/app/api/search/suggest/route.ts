import { z } from "zod";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { listProducts } from "@/services/catalog";

const querySchema = z.object({ q: z.string().trim().min(2).max(60) });

export async function GET(req: Request) {
  if (!(await rateLimit(`suggest:${clientIp(req)}`, 120, 60_000))) return Response.json({ suggestions: [] }, { status: 429 });
  const parsed = querySchema.safeParse({ q: new URL(req.url).searchParams.get("q") ?? "" });
  if (!parsed.success) return Response.json({ suggestions: [] });

  const { items } = await listProducts({ q: parsed.data.q, sort: "popularity", page: 1 });
  return Response.json(
    { suggestions: items.slice(0, 6).map((p) => ({ name: p.name, slug: p.slug })) },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
  );
}
