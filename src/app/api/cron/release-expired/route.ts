import { releaseExpiredOrders } from "@/services/checkout/expire";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Backstop for the opportunistic sweeps. Vercel Cron (daily on the Hobby plan, vercel.json) and the optional
 * GitHub Actions schedule both call this with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json(await releaseExpiredOrders(50));
}
