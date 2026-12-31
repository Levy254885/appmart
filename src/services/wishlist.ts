import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";

const MAX_ITEMS = 200;
const ref = (uid: string) => adminDb().collection("wishlists").doc(uid);

export async function getWishlistIds(uid: string): Promise<string[]> {
  const snap = await ref(uid).get();
  const ids = snap.data()?.productIds;
  return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : [];
}

export async function addToWishlist(uid: string, productId: string): Promise<"ok" | "not_found" | "full"> {
  const product = await adminDb().collection("products").doc(productId).get();
  if (!product.exists || product.data()?.status !== "published") return "not_found";
  if ((await getWishlistIds(uid)).length >= MAX_ITEMS) return "full";
  await ref(uid).set(
    { productIds: FieldValue.arrayUnion(productId), updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
  return "ok";
}

export async function removeFromWishlist(uid: string, productId: string): Promise<void> {
  await ref(uid).set(
    { productIds: FieldValue.arrayRemove(productId), updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
}
