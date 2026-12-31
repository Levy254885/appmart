import "server-only";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { finalizeByReference } from "@/services/checkout/finalize";
import { releaseOrder } from "@/services/checkout/release-order";

export interface ExpireResult { checked: number; released: number; paid: number; skipped: number }

/**
 * Releases stock held by unpaid orders whose 60-minute reservation ended. Before releasing, it asks Paystack
 * whether the customer actually paid (and finalizes the order if so). Safe to run often and concurrently.
 */
export async function releaseExpiredOrders(limit = 50): Promise<ExpireResult> {
  const snap = await adminDb().collection("orders").where("paymentStatus", "==", "pending").limit(500).get();
  const now = Timestamp.now().toMillis();
  const due = snap.docs.filter((d) => {
    const expiresAt = d.data().expiresAt as Timestamp | undefined;
    return expiresAt !== undefined && expiresAt.toMillis() < now;
  }).slice(0, limit);
  const r: ExpireResult = { checked: due.length, released: 0, paid: 0, skipped: 0 };
  for (const d of due) {
    try {
      const f = await finalizeByReference(d.data().paymentReference);
      if (f.state === "paid") r.paid++;
      else if (f.state === "pending" || f.state === "unknown_reference") { if (await releaseOrder(d.id, "expired")) r.released++; }
    } catch (err) {
      r.skipped++; // could not verify: keep the reservation rather than risk releasing a paid order
      console.error("[expire] skipped", d.id, err instanceof Error ? err.message : err);
    }
  }
  return r;
}

let last = 0;
/**
 * Opportunistic sweep, throttled to once a minute per server instance. Called after busy requests (cart pricing,
 * delivery quotes, checkout) so expired reservations are freed while the store has visitors, even when the
 * scheduled cron only runs once a day.
 */
export async function maybeSweepExpired(): Promise<void> {
  if (Date.now() - last < 60_000) return;
  last = Date.now();
  try { await releaseExpiredOrders(10); } catch (err) { console.error("[expire] sweep failed:", err instanceof Error ? err.message : err); }
}
