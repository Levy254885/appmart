# Ecommerce platform

Next.js (App Router) + TypeScript + Tailwind, Firebase (Auth, Firestore, Admin), Cloudinary, Paystack, Resend. Hosted on Vercel.

## Status

All seven phases are implemented as source code. **It has not been installed, compiled or run end to end yet**: only the pure logic has automated tests (`npm run test:unit`). Follow `docs/LAUNCH.md` (setup, test checklist, go-live) and read `docs/SECURITY.md` before taking real payments.
Every route in the original specification now has an implementation.

## What shows where (and why it can be hidden)
- A product is visible only when its **status is Published** (new products now default to Published) and it has at least one image. Admin, System check lists your latest products and says exactly why each one is hidden or visible.
- Home page: Recently added (every published product), Trending (products marked Featured), Best sellers (marked Best seller), Top deals (products with a compare-at price), Flash sale, Bundles, banners, announcement bar. Everything is also reachable through **All products** and the category menu.
- Categories: about 30 main categories with 250+ subcategories are added automatically the first time an admin opens Categories or the product form (or with the "Add standard categories" button). The store menu only shows categories that contain products.
- Caching: pages and data are cached for speed and refreshed **instantly** for all visitors whenever an admin saves anything (shared Next.js cache tag plus page revalidation). No Firestore indexes are required.

## First build checklist (read this first)

This code was written without being able to install packages or run `next build` in the authoring environment, so the first real build may report errors. To get to green quickly:

```bash
npm install
npm run typecheck        # fix or report anything printed here first
npm run test:unit        # 90+ logic tests, should all pass
npm run build            # needs only the NEXT_PUBLIC_* values below; it never contacts Firebase or Paystack
npm run dev
```

The build is deliberately independent of secrets: pages that need live data render on request, not at build time. Send the first error output you see and it can be fixed in one pass.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in values from your own Firebase / Cloudinary accounts
npm run typecheck
npm run dev
```

The app builds without credentials. Firebase and Cloudinary helpers validate env vars only when first used.

## Structure

- `src/app` routes: `(store)` storefront, `account`, `admin`, `api`
- `src/components` `ui`, `layout`, `products`, `storefront`
- `src/lib` `firebase` (client + admin), `cloudinary` (signed upload, delete, URL builder), `utils`
- `src/config` site info and validated env
- `src/types` shared types (admin-only fields like `buyingPrice` are excluded from public types)

## Security notes

- Secrets live only in server code (`server-only` guards `firebase/admin` and `cloudinary/server`).
- Admin role will come from Firebase custom claims (Phase 3), never from editable profile fields.
- Never commit `.env*` files.

## Deploy (Vercel)

Import the GitHub repo in Vercel, add every variable from `.env.example` for Production and Preview, and deploy. See `docs/LAUNCH.md`.

## Roadmap

2 Storefront · 3 Auth + Firestore + rules · 4 Admin · 5 Cart + Paystack · 6 Fulfilment · 7 SEO + launch

## Phase 2: storefront (scaffold, untested)

Built against Firestore through `src/services/catalog.ts`. With no data (or no credentials) every section renders its empty state; nothing is hardcoded.

Expected documents (written by the Phase 4 admin):

- `products`: fields from `Product` plus `searchKeywords` (see `buildSearchKeywords` in `src/lib/search/keywords.ts`), optional `brand`, `salesCount`, `buyingPrice`, `supplierId` (the last two are never sent to the browser).
- `categories`: `name, slug, parentId?, order, active, image?{url,publicId}`
- `banners`: `title, href, desktop{url,publicId}, mobile?, order, active, startsAt?, endsAt?`
- `flash_sales`: `title, active, endsAt, items[{productId, salePrice, quantity, sold}]`

Deploy `firestore.indexes.json` (`firebase deploy --only firestore:indexes`).

Known limits of the initial search: price, rating, stock, sale and brand filters run in memory over the first 200 matches. Search is prefix/keyword based. Replace `listProducts` with a dedicated engine when the catalogue grows.

Not yet built: "Recommended" and "Frequently purchased" rails (need purchase/view data), working cart/wishlist buttons (Phases 3 and 5), reviews (Phase 6), popular searches (needs search analytics).

## Phase 3: auth, profiles, rules (scaffold, untested)

- **Sessions:** the browser signs in with Firebase, then POSTs the ID token to `/api/auth/session`, which verifies it (revocation checked, must be issued within 5 minutes) and sets an httpOnly, SameSite=Lax session cookie. Server code reads it with `getSession()`, `requireUser()` and `requireAdmin()` (`src/lib/auth/server.ts`). Middleware only checks the cookie exists; real verification is in server code.
- **Roles:** only from the Firebase custom claim `role`. Grant the first admin with `npm run set-role -- you@example.com admin` (needs `.env.local` with Admin credentials), then sign in again. The `role` stored on `users/{uid}` is a server-maintained mirror; clients cannot write it.
- **Profiles:** created server-side on first sign-in; customers can change only name, phone, country, currency via `/api/account/profile`.
- **Wishlist:** `wishlists/{uid}.productIds`, synced across devices through `/api/wishlist`.
- **Mutating API routes** reject cross-origin requests (Origin check) and the session route is rate limited (per instance; use Redis/Upstash in Phase 7).
- **Rules:** `firestore.rules` allows public reads of published/active catalogue data and owner reads of personal data. All privileged writes happen through the Admin SDK. Deploy with `firebase deploy --only firestore:rules,firestore:indexes`.
- **Rule tests:** `npm run test:rules` (Firestore emulator, requires Java).
- **Enable in Firebase console:** Authentication providers Email/Password and Google; add your domains to authorized domains.

Not yet built: email verification, cart sync (Phase 5), addresses UI and orders page (Phase 6), Resend-branded password-reset emails (Phase 6; Firebase's default reset email is used until then).

## Phase 4, part 1: admin products and categories (scaffold, partly tested)

Admin routes (`/admin/*`) are guarded server-side by `requireAdmin()`; every admin API goes through `withAdmin()` (Origin check, verified session, `role === "admin"` claim) and Zod validation.

- **Products** (`/admin/products`): create, edit, delete, publish/unpublish (status), SEO fields, featured/best-seller flags, variations (attributes, per-variation SKU/price/stock), live gross profit and margin. Slug and SKU uniqueness is checked inside a Firestore transaction. Stock changes write `inventory_logs`; every change writes `audit_logs`. `searchKeywords` is generated on save so storefront search works. `buyingPrice` and `supplierId` stay server-side.
- **Cloudinary images:** the browser gets a signed, folder- and format-restricted upload signature from `/api/admin/uploads/sign` and uploads straight to Cloudinary with progress. Multi-upload, primary image, reorder, alt text, replace and delete are supported. Images removed before saving are deleted from Cloudinary immediately; saved images that are removed or replaced are deleted by the server after the product update commits (best effort, failures are logged). The server rejects image URLs that are not from your Cloudinary account.
- **Categories** (`/admin/categories`): two levels, image, order, visibility. Deleting is blocked while subcategories or products use a category.
- Money values are stored in major units (e.g. 12.50). Paystack needs minor units, so convert at the payment boundary in Phase 5.

Tests: `npm run test:unit` (pure logic: margin, slugs, search keywords, redirect guard, role parsing; 19 passing when last run). `npm run test:rules` (Firestore rules, emulator).

Still to build in Phase 4: dashboard KPIs, inventory, orders, customers, suppliers, banners, flash sales, promotions, settings. The storefront currently serves Cloudinary URLs through the Next.js image optimizer; a Cloudinary-transform loader can be added in Phase 7.

## Phase 4, part 2: remaining admin modules (scaffold, partly tested)

All use the same pattern: server-rendered page, client manager, `/api/admin/*` endpoint behind `withAdmin()` (Origin check, verified session, admin claim) with Zod validation and an `audit_logs` entry. Any successful admin change revalidates the storefront.

- **Overview** (`/admin/dashboard`): date filters (today, yesterday, 7/30/90 days, custom; UTC days), revenue per currency (never summed across currencies), orders, paid, pending, customers, active products, low stock, best sellers, recent orders and transactions, sales and order trend charts. Figures come from Firestore only. Orders and payments are created by checkout in Phase 5, so they read zero until then. Order contract is documented in `src/services/admin/stats.ts`.
- **Inventory:** set stock per product or per variation with a reason; atomic transaction plus `inventory_logs`; low/out-of-stock views and recent changes.
- **Suppliers:** contact, country, payment and delivery terms, status, product counts (derived from `products.supplierId`, not stored twice). Cannot delete a supplier that still has products.
- **Customers:** read-only list and search. Roles stay script-only (`npm run set-role`).
- **Promotions:** coupon codes (percent, fixed, free shipping), minimum subtotal, max uses, schedule. Checkout enforcement and `usedCount` come in Phase 5.
- **Flash sales:** pick products, sale price (must be below the current price), quantity; storefront shows the active sale ending soonest. `sold` is never reset by edits.
- **Banners:** desktop and mobile Cloudinary images, link, schedule, order, active flag; replaced or deleted images are removed from Cloudinary.
- **Settings:** announcement bar messages and business information (name, registered name, support contacts, address) shown in the header/footer. Nothing is pre-filled.

Not built: orders and payments admin (Phase 5), reviews moderation (Phase 6), analytics/reports exports (Phase 7), bundles, category promotions, referral codes and affiliate tracking.

Tests: `npm run test:unit` now also covers date ranges (27 passing when last run).

## Phase 5: cart, checkout, Paystack, orders (scaffold, partly tested)

### How a payment flows
1. **Cart:** the browser stores only product ids and quantities (guest: localStorage, signed in: synced to `carts/{uid}`). `/api/cart/price` prices everything from Firestore (variation prices, flash-sale prices and limits, stock, coupons).
2. **Checkout** (`/checkout`, sign-in required): delivery options come from `shipping_methods` for the chosen country and the cart's currency. Countries with no active method cannot check out.
3. **Initialize** (`POST /api/payments/paystack/initialize`): the server re-prices the cart, then in ONE Firestore transaction re-checks prices and stock, reserves stock, flash-sale units and the coupon use, allocates the order number (`ORD-YYYY-000001`), and writes the order as `pending_payment`. An idempotency key makes retries return the same order instead of creating a second one. Then it starts the Paystack transaction (amount and currency computed on the server). If Paystack init fails, the reservation is released immediately.
4. **Confirmation:** an order becomes `paid` only in `markPaid()` (`src/services/checkout/finalize.ts`), after the server has asked Paystack for the transaction and the amount, currency and reference all match. The browser redirect (`/checkout/complete`), the webhook and `POST /api/payments/paystack/verify` all call the same idempotent function. Amount/currency mismatches are recorded as `mismatch` and the order is not paid.
5. **Webhook** (`/api/payments/paystack/webhook`): HMAC-SHA512 signature check on the raw body (Paystack signs with your secret key), duplicate deliveries are claimed once in `webhook_events`, failures return 500 so Paystack retries.
6. **Expiry:** unpaid orders hold stock for 60 minutes. expired reservations are released by (a) a throttled sweep after busy requests, (b) a daily Vercel cron (the Hobby plan limit) and (c) an optional GitHub Actions schedule every 15 minutes, all calling the same safe, idempotent code (set `CRON_SECRET`); before releasing, it asks Paystack whether the order was actually paid. A payment that arrives after release is recorded and the order is flagged `refund_requested` with a note for you.
7. **Refunds:** admin order page, full or partial; recorded in `refunds`, completed when Paystack confirms (webhook `refund.processed`), optional restock for full refunds.

### Setup checklist
- `.env.local`: `NEXT_PUBLIC_APP_URL` (used for the Paystack callback), `PAYSTACK_SECRET_KEY` (use a **test** key first), `CRON_SECRET`.
- Paystack dashboard: set the webhook URL to `https://YOUR-DOMAIN/api/payments/paystack/webhook`.
- Admin, Settings, Payments: enter ONLY the currencies and methods your activated Paystack account supports (card, mobile money). Nothing is assumed.
- Admin, Shipping: add delivery methods per country (and optional regions). Fees are in the same currency as your products.
- Deploy the new indexes: `firebase deploy --only firestore:indexes,firestore:rules`.

### Test it in Paystack test mode before going live
Use Paystack's test cards/numbers from their docs. Check: a successful payment marks the order paid and shows in Admin, Payments; abandoning a payment leaves it pending and it expires; paying twice or replaying the webhook does not duplicate anything; changing a price in Firestore between cart and pay is rejected; a partial refund and a full refund both complete.

### Unverified assumptions to confirm in test mode
- All currencies you enable use 100 subunits (`src/lib/payments/money.ts`).
- The refund webhook payload includes `transaction_reference` (handled defensively in `handleRefundWebhook`).
- Mobile money works for your currency/country on your account (the checkout only passes the channel to Paystack).

### Known limits
- Checkout requires a signed-in customer. One currency per order. No tax calculation (taxes stored as 0). No emails yet (Phase 6). Orders store `supplierIds` but supplier fulfilment records arrive in Phase 6.
- `rate-limit.ts` is per server instance; use Redis/Upstash in Phase 7.
- Admin order list shows the latest 300 orders.

Tests: `npm run test:unit` (52 passing when last run) covers totals, coupons, shipping selection, order status rules, stock reservation maths, CSV export safety and webhook signatures. The transactional order, payment and refund code is **not** covered by automated tests yet: exercise it against the Firestore emulator and Paystack test mode.

## Phase 6: fulfilment, emails, reviews, addresses (scaffold, partly tested)

### Supplier fulfilment
- When an order is **paid**, the same transaction creates `fulfilments/{orderId}` and one `supplier_orders` document per supplier (items whose product has no supplier go into an "Unassigned" group). Product buying cost is snapshotted onto the items (admin-only collection).
- Admin, order page, "Supplier fulfilment": assign a supplier, **confirm stock** (note, actual cost), mark **unavailable**, add **tracking and dispatch**, mark **delivered**, or re-open. Allowed steps are enforced (`src/lib/orders/fulfilment.ts`).
- The customer-facing order status follows automatically but only **forward**: all confirmed → awaiting fulfilment, all dispatched → dispatched (and tracking is copied to the order), all delivered → delivered. If any item is unavailable the order is flagged "needs attention" and nothing advances until you substitute, re-source or refund.
- `/admin/fulfilment` lists supplier orders; the Suppliers page shows real performance figures (orders, unavailable count, average time to confirm and to dispatch) computed from them. Nothing is automated with suppliers: every step is a person recording what the supplier told them.

### Emails (Resend)
- Set `RESEND_API_KEY` and `EMAIL_FROM` (a sender on a domain verified in Resend). Without them emails are skipped and logged, never an error.
- Sent: welcome (first sign-in), order confirmed/payment received, dispatched (once, even if later marked shipped), delivered, refund processed, password reset. Each is sent at most once per event (`notifications` log, no bodies stored). Failures are logged and never block payments or fulfilment.
- Password reset uses `/api/auth/password-reset`: same answer whether or not the email has an account; falls back to Firebase's own reset email if Resend is not configured.
- WhatsApp: interface only (`src/services/notifications/whatsapp.ts`). Nothing is sent until you wire an authorised WhatsApp Business provider.

### Reviews
- Only customers with a **delivered** order can review an item, so every review is a verified purchase. One review per order item (the document id is derived from the order and item, so duplicates are impossible). Reviews start as pending.
- `/admin/reviews`: approve or reject; the product's rating and count are updated exactly inside the same transaction. The product page shows approved reviews. Review photos are not enabled.

### Addresses
- `/account/addresses`: up to 10 saved addresses with a default; checkout can prefill from them.

### Deploy notes
- `firebase deploy --only firestore:indexes,firestore:rules` (new indexes for reviews).
- Resend: verify your sending domain before going live.

### Not covered by automated tests
Transactional fulfilment, review moderation and email sending need the Firestore emulator and a real Resend account. Pure logic (status derivation, supplier transitions, email templates incl. HTML escaping) is unit tested: 62 passing when last run.

## Phase 7: SEO, performance, launch (scaffold, partly tested)

- **SEO:** `/sitemap.xml` (published products, active categories, info pages), `/robots.txt` (blocks admin, account, cart, checkout, API, search), canonical URLs, Open Graph metadata, a branded default share image, Product and BreadcrumbList structured data (rating only when real reviews exist).
- **Policy pages** (`/pages/*`, editable in Admin, Pages): About, Contact, FAQ, Shipping, Returns, Privacy, Terms, Payment information, Support. Nothing is invented: unpublished pages say so; Shipping, Payment and Contact pages automatically show your real delivery methods, enabled payment methods and business contacts. Starter templates use `[placeholders]` and must be reviewed by you (and ideally a professional).
- **Analytics:** GA4 and Meta Pixel load only after the visitor accepts the cookie banner (and only if the IDs are set). Events: product view, search, add to cart, checkout started, purchase (only after Paystack-verified payment, once per order). UTM campaign attribution is handled by GA4/Meta.
- **Performance:** all images go through Cloudinary (`f_auto,q_auto`, width capped to the rendered size); incremental caching on storefront pages; paginated, bounded Firestore queries; loading skeletons and error boundaries; shared rate limiting via Upstash when configured.
- **Docs:** `docs/LAUNCH.md` (env vars, Firebase, Vercel, test checklists, go-live), `docs/SECURITY.md` (what is enforced, known gaps).


## Phase 8: everything that was left

- **Category promotions** (Admin, Promotions): automatic percent-off by category/subcategory with a schedule. Customers always get the single lowest price among normal, flash-sale and promotion; promotions never stack. Shown on lists, filters, sorting, product pages and the cart, and **re-verified inside the order transaction**.
- **Bundles** (Admin, Bundles; `/bundles`; product pages; home): when a cart holds every item of a bundle, each complete set is charged at the bundle price as a discount line. Units are never reused across bundles; bundles apply before coupons; re-verified at payment.
- **Referral codes** (Admin, Settings, Referral program; My account, Referrals): every customer gets a permanent code and link. A friend gets a first-order discount (once, never their own code, signed-in only); when that order is **paid** the referrer receives a single-use coupon that only they can use. The reservation is released if the order expires or fails.
- **Affiliates** (Admin, Affiliates): tracking links (`/?aff=CODE`, remembered 30 days), commission on net merchandise value (shipping excluded), created when an order is paid, reduced or reversed by refunds (a clawback amount is recorded if already paid), workflow pending, approved, paid. Paying affiliates happens outside this system.
- **Review photos:** off by default; enable in Settings. Up to 3 photos per review, uploaded to the customer's own Cloudinary folder, checked in moderation.
- **Analytics** (Admin): revenue by currency (net of refunds), average order, top products, sales by category, destination and payment channel, customers with repeat orders, coupon/referral/affiliate usage, status counts. **Reports:** CSV downloads (orders, payments, products sold, commissions, inventory valuation, customers, supplier performance).
- **WhatsApp** (optional): Meta WhatsApp Business Cloud API, only for customers who opted in (My account, Profile) with an international number, and only with templates you have had approved. Disabled unless `WHATSAPP_*` variables are set (see `.env.example`).
- **Content-Security-Policy:** restricts script sources, connections, framing, forms and plugins. It starts in **report-only** mode (violations are logged by `/api/csp-report`); set `CSP_ENFORCE=true` after testing. Scripts still allow `'unsafe-inline'` because Next.js needs it; a nonce policy would make every page dynamic.
- **Discovery:** personalised "Recommended for you" (from purchases and saved items, general mix for others), "Frequently purchased" (most orders), "Popular searches" (only counted when a search had results), product attribute filters (Size, Colour and so on), and a delivery estimate by country on product pages.

### Tests
- `npm run test:unit`: 95 passing when last run (pure logic incl. promotions, bundles, referrals, commissions, CSP).
- `npm run test:rules`: Firestore security rules (emulator).
- `npm run test:flows`: end-to-end order, payment, release, coupon, bundle, promotion and refund flows against the emulator with Paystack stubbed. **Written but not yet run**; run it before launch. Writing it already caught one bug (refund restock) that is fixed.

### Still not built
Automated supplier integrations and courier APIs (manual fulfilment by design), tax calculation, guest checkout, server-side (Conversions API) ad tracking, a nonce-based CSP, multi-currency carts, and an affiliate self-service portal.
