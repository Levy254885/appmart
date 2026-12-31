import "server-only";
import { errorResponse } from "@/lib/auth/admin-api";
import { getSession, unauthorized, type Session } from "@/lib/auth/server";
import { rejectCrossOrigin } from "@/lib/security/csrf";

/** Signed-in customer endpoints: Origin check for writes, verified session, uniform error handling. */
export async function withUser(req: Request, fn: (session: Session) => Promise<Response>): Promise<Response> {
  if (req.method !== "GET") {
    const blocked = rejectCrossOrigin(req);
    if (blocked) return blocked;
  }
  const s = await getSession();
  if (!s) return unauthorized();
  try { return await fn(s); } catch (err) { return errorResponse(err); }
}
