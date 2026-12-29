import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { parseRole } from "@/lib/auth/roles";
import { toIso } from "@/lib/firebase/serialize";
import type { UserRole } from "@/types";

export interface AdminCustomer { uid: string; name: string; email: string; phone?: string; country?: string; role: UserRole; createdAt?: string }

export async function listCustomers(): Promise<AdminCustomer[]> {
  const snap = await adminDb().collection("users").orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((d) => {
    const x = d.data();
    return { uid: d.id, name: x.name ?? "", email: x.email ?? "", phone: x.phone, country: x.country, role: parseRole(x.role), createdAt: toIso(x.createdAt) };
  });
}
