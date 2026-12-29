import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import type { DecodedIdToken } from "firebase-admin/auth";
import { adminDb } from "@/lib/firebase/admin";
import { parseRole } from "@/lib/auth/roles";
import type { Customer } from "@/types";

const users = () => adminDb().collection("users");

function iso(v: unknown): string {
  const t = v as { toDate?: () => Date } | undefined;
  return t && typeof t.toDate === "function" ? t.toDate().toISOString() : new Date(0).toISOString();
}

/** Creates the profile on first sign-in; keeps the stored role mirrored from the trusted claim. */
/** Returns true when the profile was created by this call (first sign-in). */
export async function ensureUserProfile(token: DecodedIdToken): Promise<boolean> {
  const ref = users().doc(token.uid);
  const snap = await ref.get();
  const role = parseRole(token.role);
  if (!snap.exists) {
    await ref.set({
      uid: token.uid,
      name: token.name || token.email?.split("@")[0] || "Customer",
      email: token.email ?? "",
      role,
      createdAt: FieldValue.serverTimestamp(),
      ...(token.picture ? { photoURL: token.picture } : {}),
    });
    return true;
  } else if (snap.data()?.role !== role) {
    await ref.update({ role });
  }
  return false;
}

export async function getCustomer(uid: string): Promise<Customer | null> {
  const snap = await users().doc(uid).get();
  const d = snap.data();
  if (!d) return null;
  return {
    uid,
    name: d.name ?? "",
    email: d.email ?? "",
    phone: d.phone,
    photoURL: d.photoURL,
    country: d.country,
    currency: d.currency,
    whatsappOptIn: d.whatsappOptIn === true,
    role: parseRole(d.role),
    createdAt: iso(d.createdAt),
  };
}

export interface ProfileUpdate {
  name: string;
  phone?: string;
  country?: string;
  currency?: string;
  whatsappOptIn?: boolean;
}

/** Only these fields are ever writable by a customer. Role and email are not. */
export async function updateCustomerProfile(uid: string, input: ProfileUpdate): Promise<void> {
  const del = FieldValue.delete();
  await users().doc(uid).update({
    name: input.name,
    phone: input.phone ? input.phone : del,
    country: input.country ? input.country : del,
    currency: input.currency ? input.currency : del,
    whatsappOptIn: input.whatsappOptIn === true,
  });
}
