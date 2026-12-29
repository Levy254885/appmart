import "server-only";

let warned = false;

/** Sends through Resend's HTTP API. Returns "skipped" (not an error) when email is not configured. */
export async function sendEmail(m: { to: string; subject: string; html: string; text: string; idempotencyKey?: string }): Promise<"sent" | "skipped"> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    if (!warned) { warned = true; console.warn("[email] RESEND_API_KEY or EMAIL_FROM not set: emails are skipped."); }
    return "skipped";
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(m.idempotencyKey ? { "Idempotency-Key": m.idempotencyKey } : {}) },
    body: JSON.stringify({ from, to: [m.to], subject: m.subject, html: m.html, text: m.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}`);
  return "sent";
}
