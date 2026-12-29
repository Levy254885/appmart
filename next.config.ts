import type { NextConfig } from "next";

/**
 * Content-Security-Policy. Scripts need 'unsafe-inline' because Next.js injects inline bootstrap scripts; a nonce-based
 * policy would force every page to render dynamically (losing caching), so this policy restricts everything else:
 * where scripts may load from, where the page may connect, what can be framed, form targets, plugins and base URI.
 */
export function buildCsp(o: { dev?: boolean; authDomain?: string } = {}): string {
  const authHost = o.authDomain && /^[a-z0-9.-]+$/i.test(o.authDomain) ? `https://${o.authDomain}` : "";
  const d: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(o.dev ? ["'unsafe-eval'"] : []), "https://www.googletagmanager.com", "https://connect.facebook.net", "https://apis.google.com"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "font-src": ["'self'", "data:"],
    "img-src": ["'self'", "data:", "blob:", "https://res.cloudinary.com", "https://www.google-analytics.com", "https://www.googletagmanager.com", "https://www.facebook.com"],
    "connect-src": ["'self'", "https://api.cloudinary.com", "https://identitytoolkit.googleapis.com", "https://securetoken.googleapis.com", "https://www.googleapis.com", "https://*.google-analytics.com", "https://*.analytics.google.com", "https://www.googletagmanager.com", "https://www.facebook.com", "https://connect.facebook.net"],
    "frame-src": ["'self'", "https://accounts.google.com", "https://*.firebaseapp.com", ...(authHost ? [authHost] : []), "https://www.googletagmanager.com"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return [...Object.entries(d).map(([k, v]) => `${k} ${v.join(" ")}`), "upgrade-insecure-requests", "report-uri /api/csp-report"].join("; ");
}

const config: NextConfig = {
  reactStrictMode: true,
  // Lint runs in CI (`npm run lint`); a style warning must never block a production build.
  eslint: { ignoreDuringBuilds: true },
  // All images go through Cloudinary transforms (auto format/quality, width capped to the rendered size).
  images: { loader: "custom", loaderFile: "./src/lib/cloudinary/loader.ts" },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Report-only until you have tested checkout, sign-in and analytics on your domain; then set CSP_ENFORCE=true.
          { key: process.env.CSP_ENFORCE === "true" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only", value: buildCsp({ dev: process.env.NODE_ENV === "development", authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN }) },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
};

export default config;
