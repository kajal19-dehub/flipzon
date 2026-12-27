# FLIPZON — Complete Codex Build Specification

> **Shop smarter. Sell better.**
>
> Original multi-vendor e-commerce platform • Buyer marketplace • Seller portal • Admin console • Savia AI

## 0. Instructions for Codex

Act as a senior full-stack engineer, product designer, database architect, security engineer, and QA engineer. Build Flipzon as a working end-to-end application, not a static UI demo.

Flipzon is inspired by the **marketplace functionality** of Amazon, Flipkart, Meesho and Myntra, but must have its own distinct identity, layouts, logo, typography, imagery and content. Do not copy an existing marketplace's interface pixel for pixel or reuse proprietary assets.

Read this entire specification before writing code.

### Work method (mandatory)

1. Inspect the current directory, repository status, existing files, package manager, and any AGENTS.md instructions. Preserve existing work.
2. If the project is empty, scaffold it. If it exists, extend it rather than replacing it blindly.
3. Verify compatible stable dependencies and read official documentation for the chosen library versions and external services. Pin versions with a lockfile.
4. Create `IMPLEMENTATION_PLAN.md` containing all phases below, acceptance criteria, assumptions and a feature checklist; create `PROGRESS.md` to record completed, blocked and unverified items.
5. Execute Phases 1–12 in order, testing at each checkpoint. Update progress after each phase. Do not skip a phase because the UI looks finished.
6. Fix reproducible errors before advancing. Use small coherent changes. Do not suppress errors with `any`, blanket ignores, disabled tests or fake success messages.
7. Continue independently through feasible work. Ask only for genuinely required credentials, policy/business decisions or destructive actions. Never request secret values in public chat or commit them.
8. If an integration cannot run without credentials or infrastructure, build the real integration and tests, provide a clearly labeled development adapter if appropriate, and document the remaining verification. Never represent a simulation as a live transaction.
9. At the end, deliver the source code, tests, setup documentation, exact startup commands, and a truthful completion report. An error-free production launch cannot be guaranteed; evidence must determine what is ready.

## 1. Product definition

Flipzon serves a domestic Indian marketplace initially. Use INR (₹), Indian address/PIN-code formats, configurable shipping, tax, return and commission policies. Do not assume a tax rate, logistics provider, legal compliance status or business commission contract; make defaults visibly configurable and label demo values.

### Roles

| Role | Experience | Permissions |
|---|---|---|
| Buyer | Consumer storefront, shopping, profile, orders, Savia | Their own account, cart, addresses, reviews and orders |
| Seller | Distinct professional seller portal, catalog, inventory, orders, earnings, Savia | Their own store, listings and seller-specific order/earnings records |
| Administrator | Protected operations console | Approved platform-wide moderation, operational settings and audit |
| Visitor | Landing page, catalog, product detail, seller landing page | Public pages only |

Buyers and sellers have separate landing/entry paths and navigation. Never permit a user to assign themselves admin privileges. Enforce permissions on the server, regardless of UI state. If seller creation requires approval, allow onboarding/drafts while restricting public listing publication until approved.

## 2. Preferred stack and architecture

- Next.js App Router + React + strict TypeScript; supported stable versions.
- Tailwind CSS, shadcn/ui, Lucide icons, Framer Motion (or the maintained Motion React package).
- PostgreSQL and Prisma ORM, migrations and development seed.
- Auth.js: secure authentication flows with a version-compatible authentication/session strategy. Implement credentials and optional Google OAuth according to supported APIs; password hashing on the server.
- Zod for schemas, validation and environment configuration.
- Cloudinary for signed product image upload and optimized delivery.
- Razorpay for test-mode payments, secure webhooks and authorized refund workflows.
- Resend for transactional branded emails.
- OpenAI API for Savia using a server-only integration.
- Recharts for analytics.
- Vitest and Playwright; Docker Compose for local PostgreSQL.
- Prefer server-rendered pages and server-side data access where suitable; use client components for interactions only.

Use a modular monolith initially. No unnecessary microservices. Keep business rules separate from UI, and organize by domains: auth, catalog, inventory, checkout, payments, orders, seller, admin, email, AI.

Suggested structure (adapt to the actual scaffold):
```text
src/
  app/
    (public)/
    (auth)/
    (shop)/
    seller/
    admin/
    api/
  components/
    ui/
    theme/
    animation/
    storefront/
    seller/
    savia/
  features/
    auth/ catalog/ inventory/ cart/ orders/ payments/ email/ seller/ admin/ ai/
  lib/
    db/ auth/ validation/ integrations/ security/
  styles/
prisma/
tests/
  unit/
  integration/
  e2e/
public/
docs/
.env.example
docker-compose.yml
README.md
IMPLEMENTATION_PLAN.md
PROGRESS.md
```

## 3. Original visual identity

The website should feel **cozy, premium, minimalist and modern**: warm wood, vanilla, sand, espresso, golden light. Brown + yellow + beige are the main accents. Avoid a generic dashboard template, overwhelming gradients, neon accents, or copying another brand. Use a distinct Flipzon wordmark with a simple original shopping-inspired icon. Use Inter or DM Sans for the body and optionally a complementary display font for hero headings, with safe fallbacks.

### Day mode: warm sunlight

| Semantic token | Color |
|---|---|
| page background | #F8F1E6 |
| surface/cards | #FFFDF8 |
| secondary surface | #F0E2CE |
| primary brand | #53372A |
| primary hover | #3D281F |
| main text | #30231D |
| secondary text | #705C50 |
| border | #DBC9B6 |
| golden accent | #EAB84F |
| text on gold | #30231D |
| success | #34724C |
| danger | #A53838 |

### Night mode: cozy coffee house

| Semantic token | Color |
|---|---|
| page background | #1B1512 |
| surface/cards | #271E19 |
| secondary surface | #352820 |
| primary brand/accent | #E5B76E |
| accent hover | #F1CC91 |
| main text | #FFF2DF |
| secondary text | #C8B4A0 |
| border | #574237 |
| soft gold highlights | #D8A65B |
| text on gold | #251B15 |
| success | #8DCB9E |
| danger | #F2A0A0 |

Color values are starting tokens, not a substitute for accessibility testing. Check actual text/icon/button contrast and adjust token pairs as necessary to meet WCAG AA. Do not use color alone to convey stock, order or payment state.

### Theme implementation

- Provide a sun/moon theme toggle in public, authentication, buyer, seller and admin layouts.
- Offer Light / Dark / System preference; default to system on first visit.
- Persist preference locally and optionally synchronize the authenticated user's preference. Avoid server/client mismatch and flash of incorrect theme on load.
- Build semantic CSS variables consumed by every component, rather than scattering hard-coded colors.
- Apply theme to inputs, cards, product galleries, dialogs, menus, charts, checkout, loading states and Savia.
- Night mode must be truly re-designed for warm low-light comfort, not simply inverted colors. Keep image colors natural.
- Smooth theme transition (roughly 180–250 ms) for background, text and border; disable it for reduced motion or initial render.
- Use warm focus rings, clearly visible selection, keyboard navigation, and responsive layouts.

### Layout and art direction

- Use generous whitespace, editorial photography and subtle depth. Cards can have 12–20 px corners; use consistent spacing/typography scales.
- Desktop storefront: original two-level navigation, prominent search, category browsing, full-width hero, product collections, useful product cards.
- Mobile: compact header, touch-friendly search, responsive cards, bottom navigation for key shopping actions when useful, no horizontal overflow.
- Seller: left sidebar on desktop, collapsible navigation on mobile, compact metrics and readable tables.
- Realistic imagery from licensed, generated or explicitly permitted sources. Use product-appropriate images and appropriate alt text; prefer self-hosted/optimized images with documented rights. Never use other companies' logos without permission.

## 4. Premium motion and picture-to-picture transitions

Make the website memorable with cinematic but lightweight animation. Motion must support shopping rather than get in the way.

### Landing hero storyboard

Build a reusable `MotionHero` with 4 curated scenes (example: electronics, fashion, home, beauty). Each scene has a separate image, headline, concise subtitle, CTA, accessible alt text and theme-aware backdrop.

1. On first load, headline/CTA enters with gentle opacity and vertical movement; hero photo settles from slight scale (1.04 to 1).
2. Every approximately 5–6 seconds (when visible and playing), transition **one entire product photograph into the next** with overlapping crossfade, slight opposing horizontal slide (about 24–36 px), and a subtle slow scale/pan. Use 650–900 ms easing; never flash, stretch faces/products, or show hard blank gaps.
3. Stagger text transitions: outgoing copy fades out; incoming copy fades/slides in with clear synchronization. Never show conflicting scene text and images simultaneously.
4. Add a discreet progress indicator, previous/next controls and pause/play. Enable touch/swipe and keyboard navigation; stop autoplay on focus/hover or user interaction and pause when hidden/offscreen.
5. Reserve hero aspect ratio so layout does not jump. Load the first hero image eagerly; prefetch only the next useful image and lazily load others. Keep content readable in both themes.
6. On reduced motion, use immediate updates or a short opacity transition and no autoplay by default. The static hero still provides all content and CTAs.

Seller landing hero: animate a realistic seller dashboard preview and alternate distinct frames illustrating adding products, fulfilling orders and tracking earnings. Clearly label preview/sample data; do not present it as live sales.

### Motion across the platform

- Product-gallery main image smoothly crossfades or slides when changing thumbnail/color; enable accessible zoom and fullscreen viewer.
- Product-card second-image reveal on desktop hover, with a non-hover equivalent on mobile. Avoid hiding essential information.
- Category sections reveal gently on first scroll into view, with small stagger intervals. Core content remains visible if scripts fail.
- Cart drawer enters with a slide and dim backdrop; preserve focus and return it on close.
- Wishlist heart and cart add feedback use modest scale/opacity motion, not long blocking animation.
- Route transitions: short fade/translate (~150–250 ms), no global loading screen that delays navigation.
- Skeleton loading states use a muted shimmer, off in reduced motion.
- Theme toggle morphs sun/moon icon subtly. Savia button opens a smooth panel; typing indicator only while a real response is pending.
- Use composited opacity/transform effects where possible; avoid heavy filters, scroll hijacking, expensive background video, motion-induced layout shifts and animation loops that waste battery.
- Test on a small mobile viewport, desktop and reduced-motion mode.

## 5. Public landing and discovery

### Buyer landing (/)

- Original Flipzon logo, navigation, search, categories, account/cart entry and theme switch.
- MotionHero with animated images and functional CTAs.
- Popular categories (electronics, phones, laptops, fashion, footwear, home, beauty, groceries, sports, accessories).
- Featured deals, trending products, brand collections (authorized assets only), featured stores.
- Intro to Savia and how it helps with shopping.
- Become a Seller link pointing to /sell.
- Footer with contact, help, return policy, terms, privacy and newsletter opt-in. No deceptive testimonials or fabricated sale timers; clearly label development/sample content.

### Seller landing (/sell)

- Distinct hero and dashboard-preview motion.
- Benefits, onboarding steps, store management features, fee information and FAQs.
- Seller login/signup buttons that pass the correct onboarding intent.
- Fee and settlement policy displayed from configuration, not invented production terms.

## 6. Authentication and recovery

### Screens

- /login with buyer/seller entry intent, email, password, show/hide password, optional Google sign-in and remember-me behavior where supported.
- /signup with role selection, name, email, strong password, confirmation and required consent.
- /verify-email, /forgot-password, /reset-password, /forgot-email.
- Seller onboarding with business/store name, contact, business identifiers where required, business address and application status.
- Profile, verified recovery method management, password change and logout.

### Security and behavior

- Email verification; normalize email identifiers with a consistent policy; safe unique constraints and account linking.
- Use a modern supported password hashing algorithm, secure cookie/session configuration, rate limits and server validation.
- Credentials/OAuth accounts follow documented secure linking behavior. Never trust a requested role from the client.
- Forgot-password uses random high-entropy, hashed-at-rest, expiring single-use tokens. Respond generically to avoid account enumeration, and revoke/invalidate relevant sessions after a successful reset according to the security policy.
- Forgot-email means recovering sign-in access through a **previously verified alternate email or phone**; prove ownership before disclosing any masked identifier or providing sign-in assistance. Never return full registered emails to an unauthenticated requester. If no recovery method is verified, offer a documented manual recovery process; do not bypass authentication. If SMS is not configured, use verified alternate email first and explain the limitation.
- Protect registration/login/reset/recovery from abuse, brute force and account enumeration. Use audit records without logging secrets.
- Login redirects based on actual server-assigned role. A buyer must not access another buyer's data or seller/admin routes. A seller must not access a different seller's products, orders or earnings.

## 7. Email system (Resend)

Use a server-side email service interface, templates, an outbox with retry/idempotency, and a development-only adapter. Use a verified sending domain in production.

Templates in Flipzon's warm brand identity, with readable text in email clients:
- Verify email / OTP where implemented securely.
- **Exactly one welcome email per successfully created account**, for both buyer and seller, after successful signup; verification remains a separate message. Deduplicate retries by event/account key.
- Security login alert for a successful new-device or relevant security event.
- Password reset and password-changed notification.
- Order placed, payment confirmed, shipped, delivered, canceled, return/refund updates.
- Seller approval, new order, low stock.

Buyer welcome example:
- Subject: Welcome to Flipzon!
- Hello [first name], welcome to the Flipzon family. Discover amazing products and shop smarter with Savia, your AI shopping assistant. Happy shopping! — Team Flipzon
- CTA: Start shopping.

Seller welcome example:
- Subject: Welcome to Flipzon Seller!
- Hello [first name], your seller journey starts here. Set up your store, list products, and manage your business from your seller dashboard. — Team Flipzon
- CTA: Set up your store.

Log delivery state without sensitive tokens or unnecessary personal data. Never send repeated welcome emails every login. Document provider limits and test mode.

## 8. Buyer marketplace

- Browse and search catalog; debounced autocomplete, filters (category/brand/price/size/color/rating/availability), sorting and pagination.
- Product cards display image, product name, brand, price, MRP, discount when valid, rating, stock and wishlist/action.
- Product page: image gallery and motion, description, brand/manufacturer, SKU/specifications, MRP/selling price, variant choices, selected-variant inventory, warranty, seller, returns, delivery estimate when data supports it, recommended products, verified-purchase reviews.
- Persistent cart; guest cart when practical and merge safely after login; enforce quantity, stock and ownership rules.
- Wishlist, recently viewed, comparison, coupons, shipping addresses, checkout, order history/detail, status timeline, cancellation, return/refund requests, downloadable invoice/receipt.
- Only authorized fulfilled purchasers can review an item; support moderation.
- Recommendations must use real catalog data rather than made-up content.
- Include loading/error/empty states and visible actionable feedback.

Routes:
```text
/ /sell /login /signup /verify-email /forgot-email /forgot-password /reset-password
/products /products/[slug] /categories/[slug] /search /deals
/cart /checkout /checkout/success /checkout/failure /wishlist /compare
/orders /orders/[id] /profile /addresses /help
```

## 9. Seller portal

Separate dashboard layout and seller landing. Include:
- Overview: gross sales, net earnings estimate, orders by status, active products, low stock, returns, revenue charts, top products.
- Manage listings, inventory, incoming seller-specific orders, packing/shipping status, returns/refunds, earnings and eligible settlements, coupons, analytics, store settings, notifications, Savia.
- Filter/order tables by relevant status/date; paginated and mobile usable.
- Seller may update only allowed fulfillment statuses; buyer/admin/payment state cannot be forged.

### Product form

Use sections, field-level errors, draft/publish states and image upload previews.

Required data as applicable:
- Product name, description, brand, manufacturer/company, seller/store.
- Category/subcategory, SKU, specifications, variant options (colors, sizes).
- Cost price (seller-only confidential field), MRP, selling price, discount, exact amount/currency.
- Stock count per sellable variant, low-stock threshold.
- Applicable GST/tax fields, dimensions and weight, shipping details, warranty, return policy.
- Multiple ordered images with drag-and-drop/reorder, alt text and variant association.

Signed Cloudinary upload authorizations; check image size, content type, ownership and allowed transformations. Do not expose Cloudinary secrets. Delete replaced images only after confirming they are not referenced.

Calculate selling price, margin/estimated earnings and applicable configurable fees server-side. Show cost and profit only to the owning seller and authorized admin if needed. Track inventory adjustments and prevent negative stock.

Routes:
```text
/seller/onboarding /seller/dashboard /seller/products /seller/products/new
/seller/products/[id]/edit /seller/inventory /seller/orders /seller/orders/[id]
/seller/returns /seller/earnings /seller/analytics /seller/coupons
/seller/settings /seller/notifications /seller/savia
```

## 10. Checkout, Razorpay, inventory and order lifecycle

Use Razorpay **test mode** by default. Implement test checkout with actual supported methods for the configured account (e.g., UPI/cards/netbanking where enabled). Never store card or payment instrument data.

- Server recomputes all totals, coupon eligibility, discounts, shipping and configured taxes from authoritative data. Use exact monetary representation in integer paise or fixed decimals, never floats.
- In a database transaction, create pending order and seller sub-orders, immutable order-item price snapshots and time-limited inventory reservations. Handle concurrency and idempotency. Expire stale reservations and release stock safely.
- Create Razorpay order on server. Keep secret out of browser; only expose the intended public key/order details.
- Verify payment signature server-side and reconcile payment state with Razorpay as required. Verify webhook signatures against the original raw request using the configured webhook secret; process idempotently and tolerate duplicate/out-of-order events.
- Do not mark paid from a client callback alone. Use an explicit state machine and reconcile ambiguous pending/failed payment states. No duplicate charges/orders.
- Payment success, pending, failure and retry flows, cart/order updates, inventory finalization, email notification and invoice/receipt generation.
- Order states and payment states are separate. Enforce permitted transitions for each role. Admin refund actions must be authorized, tracked and reconciled with provider status; do not fake success.
- Support multi-seller carts via seller-specific sub-orders and snapshots. Each seller sees only their own portion of the order and minimal fulfillment data.
- Seller earnings ledger records gross, deductions, refunds and net balance. Real seller payouts require an enabled, approved marketplace settlement product/account. Until available, clearly label ledger/payout state as pending/manual; do not claim that money has been transferred.
- For real operation, validate all tax, invoice, shipping, KYC, refund and marketplace settlement obligations with relevant qualified reviewers and providers. Use placeholders/configuration for policies rather than claiming legal compliance.

## 11. Savia — AI shopping and seller assistant

Cozy original floating assistant button (warm golden light in night mode), accessible expandable chat panel, mobile full-height view when appropriate. Show suggestions, typing indicator, chat history, error/retry, and stop generation if supported.

### Buyer
- Find items in the actual catalog within a budget.
- Compare available products, features and prices; link to matching product pages.
- Suggest categories/gifts and answer store FAQs using real data.
- Retrieve only the logged-in buyer's authorized order status.

### Seller
- Draft product titles/descriptions and SEO copy; seller reviews before publishing.
- Suggest categories and promotional ideas, summarize actual metrics, highlight low stock.
- Query only the authenticated seller's inventory/analytics.

### Implementation and safety
- OpenAI server-side API with environment-based model selection; stream where suitable; do not expose API keys.
- Implement narrowly scoped read-only tools with server-side auth and validated inputs. Fetch prices, availability, order status and metrics from DB; never invent them.
- Treat listings/reviews and tool results as untrusted content; defend against prompt injection. Do not grant model broad DB queries or access to secrets.
- No purchases, payouts, refunds, account changes or listing publication from chat without explicit authorized user action.
- Limit requests/tokens; minimize personal data and provide chat-history deletion controls.
- Missing credentials: show labeled FAQ-only mode, not fabricated AI responses.

## 12. Admin console

Secure admin routes and audit logs. Platform overview, buyer/seller management, seller applications, product/category moderation, orders, returns/refunds, payment reconciliation, fee/coupon/banner configuration, reports and role/security controls.

Do not store or expose passwords or card details. Audit actor, action, resource and timestamp for sensitive changes. Admin accounts provisioned via documented secure process, never open signup or default production passwords.

## 13. Data model and implementation rules

Use Prisma with proper relationships, foreign keys, unique constraints, indexes, timestamps, transactions and migrations. Design schemas before UI wiring. Consider these models:
- User, Account, Session (depending on chosen Auth.js strategy), Address, RecoveryMethod, EmailVerificationToken, PasswordResetToken, ThemePreference.
- SellerProfile, Store, SellerApplication, Category, Product, ProductVariant, ProductImage, InventoryAdjustment, InventoryReservation.
- Cart, CartItem, Wishlist, WishlistItem, Coupon, CouponRedemption.
- Order, SellerOrder, OrderItem, OrderStatusEvent, Payment, PaymentEvent, Refund, ReturnRequest, Invoice, SellerEarningsLedger.
- Review, Notification, EmailOutbox/EmailDelivery, AIChatSession, AIMessage, AuditLog.

Use uniqueness and idempotency keys for email events, checkout attempts and payment events. Index product filters/search, ownership, order dates and status. Store product/price snapshots inside orders so later updates do not rewrite old purchases. Avoid unnecessary sensitive information.

## 14. Environment and developer setup

Create `.env.example`, document which variables are required vs optional, validate server configuration, and use empty placeholders:
```dotenv
DATABASE_URL=
AUTH_SECRET=
APP_URL=http://localhost:3000
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RESEND_API_KEY=
EMAIL_FROM=
OPENAI_API_KEY=
OPENAI_MODEL=
```
Adapt exact names to verified package versions and implementation. Public client variables must contain only explicitly public values. Never commit `.env` or real credentials.

Use Docker Compose for local Postgres and include setup commands compatible with Windows PowerShell. Provide a development-only seed with at least 50 realistic products across 10 categories, multiple sellers, sample ratings/orders, and deterministic test users. Use original/authorized images and clearly label sample activity. Do not seed default production accounts.

## 15. Build phases and checkpoint acceptance

### Phase 1 — Foundation
- [ ] Inspect repository; create plan/progress files.
- [ ] Initialize stack, lockfile, lint/typecheck, env schema, local DB and initial Prisma migration.
- [ ] Establish route groups, domain modules, error boundaries, reusable components.
- **Gate:** app starts; dependency install, migrations, lint and typecheck succeed.

### Phase 2 — Visual system and motion
- [ ] Implement both cozy themes with semantic tokens and persisted preference.
- [ ] Original branded buyer and seller landing pages, responsive nav and hero images.
- [ ] Build MotionHero, picture-to-picture crossfade+slide, manual controls, reduced motion.
- [ ] Build responsive storefront and seller layout shells.
- **Gate:** inspect desktop/mobile/day/night/system; check keyboard, contrast, no overflow, no flashing or broken images.

### Phase 3 — Authentication, roles and transactional emails
- [ ] Signup, login, logout, verification, password reset, verified alternate-email recovery.
- [ ] Seller onboarding/approval states, role-specific redirects, protected server routes.
- [ ] Resend templates, welcome event once per account, outbox, retry and test adapter.
- **Gate:** auth flow tests, cross-role denial, account-enumeration checks, token reuse rejection, welcome deduplication.

### Phase 4 — Catalog and seller product management
- [ ] Categories, products, variants, images, stock and initial seed.
- [ ] Seller CRUD, draft/publish, signed uploads, validation, cost/price/margin view.
- [ ] Public product listing, filters/search and animated product gallery.
- **Gate:** buyer sees valid published catalog; seller cannot edit others' products; image uploads tested or explicitly credential-blocked.

### Phase 5 — Shopping
- [ ] Cart, wishlist, recently viewed, comparison, reviews, address management.
- [ ] Product variants, server pricing, coupon and quantity validation.
- **Gate:** functional add/remove/update and persistence; no unauthorized access or invalid total acceptance.

### Phase 6 — Orders, reservations and Razorpay
- [ ] Checkout, multi-seller order splitting, transaction-safe inventory.
- [ ] Razorpay server order, signed verification and idempotent webhook handling.
- [ ] Pending/success/failure/retry and reconciliation; order email and receipt.
- **Gate:** test-mode checkout where configured, automated invalid-signature/duplicate-webhook/concurrency tests; no false paid states.

### Phase 7 — Buyer fulfillment
- [ ] Order list/detail/timeline, status-based cancellation/return/refund requests, invoices.
- [ ] Notification events and review eligibility.
- **Gate:** buyer sees only own orders; states and money totals reconcile.

### Phase 8 — Seller operations
- [ ] Orders, inventory alerts, fulfillment, returns, analytics, earnings ledger, settings.
- [ ] Real data charts for periods and top products; clear test data.
- **Gate:** metrics calculated from records, scoped seller access, no exposure of competitor costs; payouts not falsely represented.

### Phase 9 — Savia
- [ ] Floating responsive chat for buyer/seller, themes, accessible UI and streaming/loading.
- [ ] OpenAI server endpoint, authorized data tools, safeguards, fallback FAQ.
- **Gate:** Savia uses real prices/stock/orders and seller metrics, denies cross-account access, and handles missing key/rate limits.

### Phase 10 — Admin
- [ ] Moderation, approvals, user/category/order/refund operations and commission settings.
- [ ] Auditable admin authorization.
- **Gate:** only admin can run privileged actions, tested with direct API requests.

### Phase 11 — Hardening and QA
- [ ] Unit tests for totals, discounts, stock, roles, state transitions and tokens.
- [ ] Integration tests for auth, database access, email outbox, payment and AI tools.
- [ ] Playwright E2E: buyer signup/login/search/product/cart/checkout/order; seller signup/create product/orders; admin authorization.
- [ ] Visual checks at 360, 390, 768, 1024 and 1440 px in both themes. Test system theme, persisted theme, hero animation, pause/swipe/keyboard, reduced motion, focus, image fallback, slow network and loading.
- [ ] Validate security: rate limiting, CSRF where relevant, output escaping, upload restrictions, secure cookies, secret scanning, ownership, webhook verification, privacy-safe logs.
- [ ] Review performance (image optimization, bundle sizes, server queries, layout shifts, no unnecessary client-side rendering).
- **Gate:** all feasible checks pass. Record unavailable integrations, test mode and limitations, never hide failing tests.

### Phase 12 — Packaging and handoff
- [ ] Final clean install, migration, seed, lint, typecheck, unit/integration/E2E tests and production build.
- [ ] README with architecture, setup, Windows commands, integrations, demo/test accounts, migrations, deployment, production onboarding, troubleshooting.
- [ ] Document provider dashboards and verified official instructions for keys/domain/webhook setup. Never place secrets into repo.
- [ ] Documentation of demo vs real service paths, environment configuration, remaining business and deployment decisions.
- **Gate:** local setup can be followed from README; final report lists actual command results and unverified live workflows.

## 16. Definition of done

Flipzon is complete for this scope when:
- Buyer and seller have distinct functional landing pages, signup/login, protected experiences and persistent day/night mode.
- Smooth one-photo-to-next hero transitions and product-gallery motion work without harming accessibility or navigation.
- Successful new signups trigger deduplicated professional Flipzon welcome emails when the email service is configured.
- Verified account recovery and secure password resets function.
- Buyers can browse, search, purchase and manage orders; sellers can manage costs, images, brands, companies, pricing, products, inventory and order operations.
- Razorpay test-mode payment, signature verification, idempotency and order lifecycle work when configured.
- Savia can assist both roles using authorized real data when configured.
- Admin functions are protected and auditable.
- Build/tests are verified, no known unresolved critical reproducible defects are concealed, and documented limitations remain explicit.

**Start now with Phase 1. Work phase by phase; do not stop after designing the landing page.**
