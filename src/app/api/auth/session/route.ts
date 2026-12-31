import { cookies } from "next/headers";
import { z } from "zod";
import { adminAuth } from "@/lib/firebase/admin";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/constants";
import { notifyWelcome, safeNotify } from "@/services/notifications";
import { shouldBootstrapAdmin } from "@/lib/auth/bootstrap";
import { ensureUserProfile } from "@/services/users";

const body = z.object({ idToken: z.string().min(20).max(4096) });

export async function POST(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  if (!await rateLimit(`session:${clientIp(req)}`, 20, 60_000)) {
    return Response.json({ error: "Too many attempts. Try again shortly." }, { status: 429 });
  }

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  try {
    const auth = adminAuth();
    const decoded = await auth.verifyIdToken(parsed.data.idToken, true);
    // Only exchange a freshly issued token (signed in within the last 5 minutes).
    if (Date.now() / 1000 - decoded.auth_time > 5 * 60) {
      return Response.json({ error: "Please sign in again" }, { status: 401 });
    }
    // First-admin bootstrap: a verified email listed in BOOTSTRAP_ADMIN_EMAILS gets the admin role.
    // No cookie is issued on this pass; the browser fetches a fresh token that carries the role and asks again.
    if (shouldBootstrapAdmin(decoded, process.env.BOOTSTRAP_ADMIN_EMAILS)) {
      await auth.setCustomUserClaims(decoded.uid, { role: "admin" });
      return Response.json({ ok: true, refresh: true });
    }
    const created = await ensureUserProfile(decoded);
    if (created && decoded.email) await safeNotify(() => notifyWelcome(decoded.uid, decoded.name || decoded.email!.split("@")[0]!, decoded.email!));
    const cookie = await auth.createSessionCookie(parsed.data.idToken, { expiresIn: SESSION_MAX_AGE_SECONDS * 1000 });
    (await cookies()).set(SESSION_COOKIE, cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[auth/session]", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not sign you in" }, { status: 401 });
  }
}

export async function DELETE(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const store = await cookies();
  const value = store.get(SESSION_COOKIE)?.value;
  store.delete(SESSION_COOKIE);
  if (value) {
    try {
      const decoded = await adminAuth().verifySessionCookie(value);
      await adminAuth().revokeRefreshTokens(decoded.uid);
    } catch {
      /* already invalid */
    }
  }
  return Response.json({ ok: true });
}
