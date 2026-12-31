import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { adminAuth } from "@/lib/firebase/admin";
import { parseRole } from "@/lib/auth/roles";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import type { UserRole } from "@/types";

export interface Session {
  uid: string;
  email?: string;
  role: UserRole;
}

/** Verifies the session cookie (including revocation). Cached per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!value) return null;
  try {
    const d = await adminAuth().verifySessionCookie(value, true);
    return { uid: d.uid, email: d.email, role: parseRole(d.role) };
  } catch {
    return null;
  }
});

export async function requireUser(next = "/account/profile"): Promise<Session> {
  const s = await getSession();
  if (!s) redirect(`/account/login?next=${encodeURIComponent(next)}`);
  return s;
}

/** Non-admins get a 404 so admin routes are not discoverable. */
export async function requireAdmin(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/account/login?next=/admin/dashboard");
  if (s.role !== "admin") notFound();
  return s;
}

export const unauthorized = () => Response.json({ error: "Sign in required" }, { status: 401 });
