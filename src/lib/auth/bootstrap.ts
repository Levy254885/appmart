/**
 * First-admin bootstrap without a terminal. If the signed-in person's VERIFIED email is listed in the
 * BOOTSTRAP_ADMIN_EMAILS setting (comma separated), they are granted the admin role on sign-in.
 * Unverified emails never qualify, so nobody can claim an admin address by simply registering with it.
 */
export function shouldBootstrapAdmin(token: { email?: string; email_verified?: boolean; role?: unknown }, list: string | undefined): boolean {
  if (token.role === "admin" || token.email_verified !== true || !token.email) return false;
  const allowed = (list ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(token.email.trim().toLowerCase());
}
