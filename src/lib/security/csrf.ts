/** Rejects cross-site state-changing requests. Browsers always send Origin on these. */
export function rejectCrossOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    if (origin && host && new URL(origin).host === host) return null;
  } catch {
    /* fall through */
  }
  return Response.json({ error: "Forbidden" }, { status: 403 });
}
