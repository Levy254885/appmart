import { adminAuth } from "@/lib/firebase/admin";
import { sendEmail } from "@/lib/email/send";
import { rejectCrossOrigin } from "@/lib/security/csrf";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { siteConfig } from "@/config/site";
import { passwordResetSchema } from "@/lib/validation/phase6";
import { buildPasswordResetEmail } from "@/services/notifications";

/**
 * Always answers the same way so it cannot be used to discover which emails have accounts.
 * `sent:false` tells the browser to fall back to Firebase's built-in reset email (used when Resend is not configured).
 */
export async function POST(req: Request) {
  const blocked = rejectCrossOrigin(req);
  if (blocked) return blocked;
  const parsed = passwordResetSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  const { email } = parsed.data;
  if (!await rateLimit(`reset-ip:${clientIp(req)}`, 10, 60 * 60_000) || !await rateLimit(`reset:${email}`, 3, 60 * 60_000)) {
    return Response.json({ ok: true, sent: true }); // do not reveal throttling per address
  }
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return Response.json({ ok: true, sent: false });
  try {
    const link = await adminAuth().generatePasswordResetLink(email, { url: `${siteConfig.url}/account/login` });
    const mail = await buildPasswordResetEmail(link);
    await sendEmail({ to: email, ...mail });
  } catch (err) {
    // unknown email or provider hiccup: say nothing different to the caller
    console.error("[password-reset]", err instanceof Error ? err.message : err);
  }
  return Response.json({ ok: true, sent: true });
}
