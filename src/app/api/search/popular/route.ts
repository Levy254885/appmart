import { popularSearches } from "@/services/search-terms";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ terms: await popularSearches() }, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800" } });
}
