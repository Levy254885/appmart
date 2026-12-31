import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { paystackSecret } from "@/lib/paystack/client";
import { verifyPaystackSignature } from "@/lib/paystack/signature";
import { finalizeByReference } from "@/services/checkout/finalize";
import { handleRefundWebhook } from "@/services/checkout/refunds";

export const maxDuration = 30; // Vercel: payment calls may wait on Paystack

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const raw = await req.text(); // signature is computed over the exact raw body
  let secret: string;
  try { secret = paystackSecret(); } catch { return new Response("Not configured", { status: 503 }); }
  if (!verifyPaystackSignature(raw, req.headers.get("x-paystack-signature"), secret)) return new Response("Invalid signature", { status: 401 });

  let event: { event?: string; data?: Record<string, unknown> };
  try { event = JSON.parse(raw); } catch { return new Response("Bad request", { status: 400 }); }

  // Identical deliveries are claimed once; finalization is also idempotent on its own.
  const ref = adminDb().collection("webhook_events").doc(createHash("sha256").update(raw).digest("hex"));
  const claimed = await adminDb().runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (s.exists && s.data()?.status === "done") return false;
    tx.set(ref, { event: event.event ?? "unknown", status: "processing", receivedAt: FieldValue.serverTimestamp() }, { merge: true });
    return true;
  });
  if (!claimed) return Response.json({ ok: true, duplicate: true });

  try {
    const data = event.data ?? {};
    if (event.event === "charge.success" && typeof data.reference === "string") await finalizeByReference(data.reference);
    else if (event.event === "refund.processed") await handleRefundWebhook("processed", data);
    else if (event.event === "refund.failed") await handleRefundWebhook("failed", data);
    await ref.update({ status: "done", processedAt: FieldValue.serverTimestamp() });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[webhook]", event.event, err instanceof Error ? err.message : err);
    await ref.update({ status: "failed", error: err instanceof Error ? err.message.slice(0, 300) : "error" }).catch(() => undefined);
    return new Response("Processing failed", { status: 500 }); // Paystack retries non-2xx responses
  }
}
