// Business details are configuration, not invented facts.
// Replace via env or the admin Settings page (Phase 4).
export const siteConfig = {
  name: process.env.NEXT_PUBLIC_SITE_NAME ?? "YourStore",
  description: "Affordable, trending and useful products delivered to your door.",
  url: process.env.NEXT_PUBLIC_APP_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"),
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "",
  supportPhone: process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? "",
} as const;
