import { getSession } from "@/lib/auth/server";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { getRecommended } from "@/services/recommendations";

export async function GET(req: Request) {
  if (!(await rateLimit(`recs:${clientIp(req)}`, 60, 60_000))) return Response.json({ products: [] }, { status: 429 });
  const s = await getSession();
  const products = await getRecommended(s?.uid).catch((e) => { console.error("[recs]", e instanceof Error ? e.message : e); return []; });
  return Response.json({ products }, { headers: { "Cache-Control": "private, no-store" } });
}
