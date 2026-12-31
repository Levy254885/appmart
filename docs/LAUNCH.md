# Launch guide

Work through this top to bottom. Use Firebase/Paystack **test** credentials until the final section.

## 1. Accounts and environment variables

| Variable | Where it comes from | Scope |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Your production URL, e.g. `https://shop.example.com` (used for Paystack callbacks, sitemap, emails) | all |
| `NEXT_PUBLIC_SITE_NAME` | Store name used before Settings are filled in | all |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` | Firebase console, Project settings, Web app | all |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Firebase console, Service accounts, generate key (keep `\n` escapes) | server only |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary dashboard | secret is server only |
| `PAYSTACK_SECRET_KEY` (`PAYSTACK_PUBLIC_KEY` optional) | Paystack dashboard, API keys. **Test key for Preview, live key only for Production** | server only |
| `CRON_SECRET` | Any long random string; Vercel Cron sends it as a Bearer token | server only |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend, after verifying your sending domain | server only |
| `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_META_PIXEL_ID` | Optional. Nothing loads without them, and only after visitors accept cookies | all |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_ORDER_PAID/DISPATCHED/DELIVERED` | Optional, Meta WhatsApp Business. Templates must be approved by Meta; body = "Hi {{1}}, ... order {{2}} ..." | server only |
| `CSP_ENFORCE` | Leave empty first (report-only). Set `true` once the browser console and server logs show no needed resource blocked | server only |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional but recommended: shared rate limiting | server only |

Set Production and Preview values separately. Never put the Paystack live key in Preview.

## 2. Firebase
1. Authentication: enable Email/Password and Google; add your production and preview domains to Authorized domains.
2. `firebase deploy --only firestore:rules,firestore:indexes` (indexes take a few minutes to build).
3. Create your admin. No terminal: in Vercel add `BOOTSTRAP_ADMIN_EMAILS=you@gmail.com`, redeploy, then sign in at `/account/login` with **Continue with Google** using that exact address and open `/admin/dashboard`; afterwards delete the variable. (Terminal alternative: register, then `npm run set-role -- you@example.com admin` and sign in again.) Only verified emails qualify, so registering with the address by email and password does not work.
4. Turn on **multi-factor authentication** for admin accounts (Firebase Authentication settings) and enable **Firestore backups / point-in-time recovery**.

## 3. Vercel
1. Import the GitHub repository in Vercel. Framework: Next.js (detected). Node 20 or newer.
2. Add every variable from the table above under Project Settings, Environment Variables, for **Production** and (with test keys) **Preview**. `NEXT_PUBLIC_APP_URL` should be your final domain for Production; Preview falls back to the deployment's own URL.
3. **Releasing unpaid orders (works on the free Hobby plan).** Customers who start checkout but never pay hold stock for 60 minutes. Three mechanisms free it, so you do not need Vercel Pro:
   - Busy requests (cart pricing, delivery quotes, checkout) trigger a throttled sweep after they respond, so reservations are freed whenever the store has visitors.
   - `vercel.json` runs the cron endpoint **daily** (the most Hobby allows) as a backstop.
   - Optional but recommended: `.github/workflows/release-expired.yml` calls the same endpoint every 15 minutes for free. Add the repository **Secret** `CRON_SECRET` (same value as in Vercel) and the repository **Variable** `SITE_URL` (e.g. `https://shop.example.com`). GitHub pauses scheduled workflows after 60 days without repository activity, and runs can be a few minutes late.
   On Vercel **Pro** you can change the schedule in `vercel.json` to `*/15 * * * *` and drop the GitHub workflow. (Hobby is also for non-commercial use only; a real store should be on Pro.)
4. Add your domain and set `NEXT_PUBLIC_APP_URL` to it.
5. Paystack dashboard: webhook URL = `https://YOUR-DOMAIN/api/payments/paystack/webhook`.
6. Every pull request gets a Preview deployment automatically; main deploys to Production.

## 4. Configure the business (Admin)
1. Settings: business details, announcement messages. Settings, Payments: only the currencies and methods your Paystack account supports.
2. Shipping: a delivery method for every country you can really serve.
3. Pages: write and publish About, Returns, Privacy, Terms, FAQ (starter text is provided; replace all `[placeholders]` and have it professionally reviewed). Shipping policy, Payment information and Contact add live facts automatically.
4. Categories, suppliers, products (with images), banners.

## 4b. Growth features (all optional, all off until you configure them)
- Promotions: category promotions and coupons. Bundles: pick 2+ items and a lower set price. Referral program: enable and set percentages in Settings. Affiliates: add partners, share their `/?aff=CODE` link, approve and pay commissions from the Affiliates page. Review photos: switch on in Settings.
- Run `npm run test:flows` (needs Java) and fix anything it reports before taking real payments.
- Roll out the CSP: deploy in report-only, browse the whole store including checkout, sign-in, analytics and uploads, check for `[csp-report]` log lines, add any legitimate host to `buildCsp` in `next.config.ts`, then set `CSP_ENFORCE=true`.

## 5. Test checklist (test mode)
**Customer:** register, log in, reset password, search, browse a category, open a product, pick a variation, add to cart, apply a coupon, check out, pay with a Paystack test card, see the order, receive the emails (if Resend is set), track delivery, review after delivery.
**Growth:** a category promotion lowers prices everywhere and the cart matches; a bundle discount appears only when the whole set is in the cart; a referral code works once for a friend's first order only and the referrer gets a coupon after payment; an affiliate order creates a pending commission and a refund reduces it; WhatsApp messages reach only opted-in numbers.
**Admin:** create a product with several images (reorder, primary, delete, replace), edit stock, create a category, view the order, confirm with the supplier, dispatch with tracking, mark delivered, issue a partial and a full refund, export orders.
**Payments:** success; abandoned (order expires and stock returns); failed card; replay the same webhook twice (one order, one email); pay with a wrong amount via a tampered request (must not become paid); mobile money if enabled.
**Security:** a second customer cannot open the first one's order URL; a customer gets a 404 on `/admin`; changing a price in the browser's request is ignored; an un-signed webhook gets 401; upload without admin rights is rejected.
**Mobile (real phone, 360px and 414px wide):** header, search with suggestions, bottom navigation, two-column grids, filters panel, product gallery, cart, checkout form (no zoom on focus, keyboard does not hide the pay button), cookie banner not covering the bottom navigation.
**Performance:** run Lighthouse on home, category and product pages; confirm images are served as AVIF/WebP from Cloudinary (Network tab) and the first banner is not lazy-loaded.

## 6. If something is not showing
Open **Admin, System check**. It runs live checks (database connection, categories, products published vs draft, banners, delivery methods, payment settings, missing environment variables) and lists your latest products with the reason each one is, or is not, visible. The storefront needs no custom Firestore indexes; the old index notes below only matter for very large catalogues.

## 6b. Firestore indexes (optional)
Open every storefront list (home, category with each sort, search, deals), the admin lists (orders, reviews, fulfilment, inventory) and the dashboard. A missing index shows an error in the server logs with a link that creates it; add that index to `firestore.indexes.json` so it is versioned.

## 7. Go live
1. Switch Production to the **live** Paystack key and webhook; keep Preview on test keys.
2. Make one real, small purchase and refund it.
3. Submit `/sitemap.xml` to Google Search Console; check `/robots.txt`.
4. Confirm the cookie banner appears (if GA/Pixel IDs are set) and nothing loads before accepting.
