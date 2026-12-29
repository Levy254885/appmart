import { clientIp, rateLimit } from "@/lib/security/rate-limit";

/** Receives CSP violation reports (browsers send them automatically) so you can tune the policy before enforcing it. */
export async function POST(req: Request) {
  if (!(await rateLimit(`csp:${clientIp(req)}`, 30, 60_000))) return new Response(null, { status: 204 });
  const text = (await req.text().catch(() => "")).slice(0, 1500);
  if (text) console.warn("[csp-report]", text);
  return new Response(null, { status: 204 });
}
