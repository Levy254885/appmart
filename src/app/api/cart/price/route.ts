import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { priceSchema } from "@/lib/validation/checkout";
import { errorResponse } from "@/lib/auth/admin-api";
import { priceCart } from "@/services/checkout/price-cart";

export async function POST(req: Request) {
  if (!await rateLimit(`price:${clientIp(req)}`, 60, 60_000)) return Response.json({ error: "Too many requests" }, { status: 429 });
  try {
    const body = priceSchema.parse(await req.json().catch(() => null));
    return Response.json(await priceCart(body.items, body.couponCode), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
