import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { finalizeByReference } from "@/services/checkout/finalize";
import { releaseOrder } from "@/services/checkout/release-order";

export const dynamic = "force-dynamic";

/** Vercel Cron calls this every 15 minutes (vercel.json) with `Authorization: Bearer $CRON_SECRET`. */
export const maxDuration = 60;
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });

  const snap = await adminDb().collection("orders").where("paymentStatus", "==", "pending").where("expiresAt", "<", Timestamp.now()).limit(50).get();
  let released = 0, paid = 0, skipped = 0;
  for (const d of snap.docs) {
    try {
      // Ask Paystack first: a customer may have paid without the webhook arriving yet.
      const r = await finalizeByReference(d.data().paymentReference);
      if (r.state === "paid") paid++;
      else if (r.state === "pending" || r.state === "unknown_reference") { if (await releaseOrder(d.id, "expired")) released++; }
    } catch (err) {
      skipped++; // could not verify: keep the reservation rather than risk releasing a paid order
      console.error("[cron] skipped", d.id, err instanceof Error ? err.message : err);
    }
  }
  return Response.json({ checked: snap.size, released, paid, skipped });
}
