/** Only allow same-site relative paths after login (prevents open redirects). */
export function safeNext(next: string | undefined | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/account/profile";
  return next;
}
