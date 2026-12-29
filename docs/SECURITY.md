# Security notes

## Enforced in code
- **Prices, stock, discounts, totals and payment status are never taken from the browser.** The cart holds ids and quantities; the server re-prices from Firestore, re-checks inside the order transaction, and computes the Paystack amount.
- **Orders become paid only in one function** (`markPaid`), after Paystack confirms the transaction and the amount, currency and reference match. Webhooks are signature-verified (HMAC-SHA512 on the raw body, constant-time compare) and de-duplicated; processing is idempotent.
- **Roles come only from Firebase custom claims.** Admin pages/APIs verify the session cookie (with revocation check) on every request; non-admins get 404/403. Profile writes cannot touch `role`.
- **Admin writes use the Admin SDK only.** Firestore rules deny all client writes to catalogue, orders, payments, reviews, carts and back-office data, and allow reads only for published/own data (tested in `tests/firestore.rules.test.ts`).
- **Input validation:** Zod on every API; strict schemas reject unknown fields. Cloudinary uploads are signed per request with fixed folder and formats; the server rejects image URLs from other accounts.
- **CSRF:** state-changing routes require a same-origin `Origin`; the session cookie is `httpOnly`, `SameSite=Lax`, `Secure` in production.
- **Rate limiting** on sign-in session, password reset, price/quote, checkout, reviews and search suggestions (shared via Upstash if configured, otherwise per instance).
- **Secrets stay server-side** (`server-only` imports); public IDs for analytics are validated before being placed into script URLs.
- **Output safety:** React escapes text; policy pages use a data-only text format (no HTML); JSON-LD escapes `<`; email templates escape every dynamic value.
- **Headers:** HSTS, `nosniff`, frame denial, referrer and permissions policies, and a Content-Security-Policy (report-only until `CSP_ENFORCE=true`).
- **Discount integrity:** flash-sale, category-promotion, bundle, coupon and referral prices are all re-checked against fresh data inside the order transaction; a changed offer returns a 409 instead of charging a different amount. Referral abuse controls: first paid order only, one reservation per customer, never your own code, reward only after verified payment, reward coupons bound to the referrer's account.
- **Customer uploads (review photos):** signed per request, restricted to the customer's own folder and image formats, only when enabled, shown only after moderation.
- **WhatsApp:** only opted-in customers, only approved templates, de-duplicated per event.
- **Privacy:** analytics/advertising tags load only after explicit consent; purchases are reported only after server-verified payment; password reset does not reveal whether an email has an account.

## Known gaps and recommended actions
- **The CSP still allows inline scripts** (Next.js requires them unless you move to nonces, which makes every page dynamic). It does restrict script hosts, connections, framing, forms and plugins. Run it in report-only first, then enforce.
- **Rate limiting without Redis is per instance** (not a hard global limit). Configure Upstash for launch.
- **Customers can technically read their own order documents via the client SDK**, which include supplier ids but no costs; the app itself only reads server-side. Tighten the `orders` rule to admin-only if you prefer.
- **Admin accounts:** enable MFA, use unique strong passwords, keep the admin list short; revoke with `npm run set-role -- email customer`.
- **Operations:** rotate Paystack/Cloudinary/Firebase keys if exposed; enable Firestore backups; review `audit_logs` and the Payments page for `mismatch` entries; keep dependencies updated (`npm audit`).
- **Not independently reviewed:** this code has not had a professional penetration test or a legal/privacy review. Get both before processing significant volume or personal data at scale.
