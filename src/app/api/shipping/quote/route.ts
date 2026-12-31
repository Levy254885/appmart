import { after } from "next/server";
import { maybeSweepExpired } from "@/services/checkout/expire";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { availableMethods } from "@/lib/shipping/select";
import { quoteSchema } from "@/lib/validation/checkout";
import { errorResponse } from "@/lib/auth/admin-api";
import { loadShippingMethods } from "@/services/checkout/config";
import { priceCart } from "@/services/checkout/price-cart";

export async function POST(req: Request) {
  after(maybeSweepExpired); // frees expired reservations after responding
  if (!await rateLimit(`quote:${clientIp(req)}`, 60, 60_000)) return Response.json({ error: "Too many requests" }, { status: 429 });
  try {
    const b = quoteSchema.parse(await req.json().catch(() => null));
    const cart = await priceCart(b.items, b.couponCode);
    const options = cart.currency ? availableMethods(await loadShippingMethods(b.country), b.country, b.region, cart.currency, cart.subtotal) : [];
    return Response.json({ cart, options }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
