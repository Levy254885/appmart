import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { toIso } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import { cloudImagePrefix } from "@/lib/cloudinary/server";
import { getPublicSettings } from "@/services/settings";
import { cached } from "@/lib/utils/cache";

export interface ReviewView { images: Array<{ url: string; publicId: string }>; id: string; productId: string; userName: string; rating: number; title?: string; body: string; verifiedPurchase: boolean; status: string; createdAt?: string; productName?: string }

/** "Amina Hassan" -> "Amina H." so full names are never shown publicly. */
export function publicName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "Customer";
  const last = parts.length > 1 ? parts[parts.length - 1]![0] : "";
  return last ? `${first} ${last.toUpperCase()}.` : first;
}

const toView = (id: string, x: FirebaseFirestore.DocumentData): ReviewView => ({ images: Array.isArray(x.images) ? x.images : [], id, productId: x.productId, userName: x.userName, rating: x.rating, title: x.title, body: x.body, verifiedPurchase: Boolean(x.verifiedPurchase), status: x.status, createdAt: toIso(x.createdAt), productName: x.productName });

/** Only delivered orders can be reviewed; the review id is derived from the order item, so duplicates are impossible. */
export async function createReview(uid: string, input: { orderId: string; itemIndex: number; rating: number; title?: string; body: string; images?: Array<{ url: string; publicId: string }> }) {
  const db = adminDb();
  const order = (await db.collection("orders").doc(input.orderId).get()).data();
  if (!order || order.customerId !== uid) throw new ApiError(404, "Order not found");
  if (order.status !== "delivered") throw new ApiError(400, "You can review items once the order is delivered.");
  const item = (order.items as Array<{ productId: string; name: string }>)[input.itemIndex];
  if (!item) throw new ApiError(400, "That item is not in this order.");
  const images = input.images ?? [];
  if (images.length) {
    if (!(await getPublicSettings()).reviewPhotos) throw new ApiError(400, "Review photos are not enabled.");
    const prefix = cloudImagePrefix();
    if (images.some((i) => !i.url.startsWith(prefix) || !i.publicId.startsWith(`reviews/${uid}/`))) throw new ApiError(400, "Invalid photo.");
  }
  const user = (await db.collection("users").doc(uid).get()).data();
  try {
    await db.collection("reviews").doc(`${input.orderId}_${input.itemIndex}`).create({
      productId: item.productId, productName: item.name, orderId: input.orderId, itemIndex: input.itemIndex, userId: uid,
      userName: publicName(String(user?.name ?? order.customer?.name ?? "Customer")), rating: input.rating,
      ...(input.title ? { title: input.title } : {}), body: input.body, ...(images.length ? { images } : {}), status: "pending", verifiedPurchase: true, createdAt: FieldValue.serverTimestamp(),
    });
  } catch (e) {
    if ((e as { code?: number }).code === 6) throw new ApiError(409, "You have already reviewed this item.");
    throw e;
  }
}

export async function reviewedIndexes(uid: string, orderId: string): Promise<Map<number, string>> {
  const snap = await adminDb().collection("reviews").where("orderId", "==", orderId).where("userId", "==", uid).get();
  return new Map(snap.docs.map((d) => [Number(d.data().itemIndex), String(d.data().status)]));
}

export async function approvedReviews(productId: string): Promise<ReviewView[]> {
  try {
    return await cached(["approved-reviews", productId], 60, async () => {
      const snap = await adminDb().collection("reviews").where("productId", "==", productId).limit(200).get();
      return snap.docs.filter((d) => d.data().status === "approved").map((d) => toView(d.id, d.data())).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 20);
    });
  } catch (err) {
    console.error("[reviews]", err instanceof Error ? err.message : err);
    return [];
  }
}

export async function listReviews(status: string): Promise<ReviewView[]> {
  const snap = await adminDb().collection("reviews").where("status", "==", status).limit(300).get();
  return snap.docs.map((d) => toView(d.id, d.data())).sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 100);
}

/** Approving/rejecting keeps the product's rating exact (sum and count) inside one transaction. */
export async function setReviewStatus(id: string, status: "approved" | "rejected" | "pending", uid: string) {
  const db = adminDb();
  await db.runTransaction(async (tx) => {
    const rRef = db.collection("reviews").doc(id);
    const r = (await tx.get(rRef)).data();
    if (!r) throw new ApiError(404, "Review not found");
    const pRef = db.collection("products").doc(r.productId);
    const p = (await tx.get(pRef)).data();
    if (r.status === status) return;
    let sum = Number(p?.ratingSum ?? Number(p?.rating ?? 0) * Number(p?.reviewCount ?? 0));
    let count = Number(p?.reviewCount ?? 0);
    if (r.status === "approved") { sum -= r.rating; count -= 1; }
    if (status === "approved") { sum += r.rating; count += 1; }
    tx.update(rRef, { status, moderatedBy: uid, moderatedAt: FieldValue.serverTimestamp() });
    if (p) tx.update(pRef, { ratingSum: sum, reviewCount: Math.max(0, count), rating: count > 0 ? Math.round((sum / count) * 10) / 10 : 0 });
  });
}
