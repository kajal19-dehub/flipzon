# Flipzon implementation checklist
Use the supplied guide sections 1–16 as acceptance criteria. Preserve source, work in order, log evidence and limitations in PROGRESS.md. Assume a local India-only demonstration, amounts in paise, explicit test data and configurable policies. External calls require owner credentials. No live charges or payouts. Test with PostgreSQL and Chromium.
- [x] 1 Foundation. Lock dependencies, configure env, migrate schema, scaffold routes and components. Start, lint and compile.
- [x] 2 Visual design. Buyer and seller, themed responsive navigation, accessible four-photo motion. Inspect viewport, contrast and controls.
- [x] 3 Auth and mail. Verified accounts, role gates, onboarding, recovery, transactional outbox. Check denial, replay, generic responses and deduplication.
- [x] 4 Catalog. Seed 50 products, variants, seller forms, uploads, public search and gallery. Verify visibility, ownership and validation.
- [x] 5 Shopping. Persistent lists, cart, addresses, discounts and reviews. Check quantities, ownership and authoritative pricing.
- [x] 6 Checkout. Split orders, reserve inventory, reconcile Razorpay, receipts and mail. Test concurrency, signatures, replays and expiry.
- [x] 7 Fulfillment. Buyer history, cancellation, returns and invoices. Verify scope, eligibility and totals.
- [x] 8 Seller. Fulfillment, alerts, settings, coupons, charts and ledger. Verify store isolation and financial calculations.
- [x] 9 Savia. Role-scoped reads, chat and FAQ mode. Test data scope and failure modes.
- [x] 10 Admin. Approvals, moderation, configuration, orders and refunds. Test access and audit trail.
- [x] 11 QA. Integration, e2e journeys, security, responsive matrix, motion, performance and accessibility review.
- [x] 12 Handoff. Clean install and database, repeat checks, production build, document startup, provider setup and gaps.

## Customer support follow-up

- [x] Keep Help, Contact and Returns separate. Combine Terms & Privacy in one link and keep Newsletter separate.
- [x] Show the creator and public support address. Store messages and add an admin inbox.
- [x] Explain the active return policy and connect buyers to shipment requests and tracking.
- [x] Group Help answers by account, orders, returns, payments and selling.
- [x] Verify the new journeys on a fresh database and review both themes.

## Sign-in follow-up

- [x] Share the Flipzon logo, simplify login and keep recovery accessible.
- [x] Add the signup prompt and buyer Google sign-in state.
- [x] Test the sign-in screen, redirects, recovery and Google callbacks locally. Live Google sign-in requires credentials.
- [x] Verify the 8-character password minimum and concise errors for signup, reset and password changes.

## Signup email follow-up

- [x] Separate signup confirmation from account recovery messages.
- [x] Dispatch new greetings and verification links after signup, with worker retries.
- [x] Verify local delivery, recipient selection, deduplication and provider retries.
- [ ] Verify delivery to a real mailbox once a sending key and verified sender are configured.

## Dashboard follow-up

- [x] Route signup, login and provider callbacks to the correct dashboard.
- [x] Verify database persistence, account isolation and email verification gates.
- [x] Review dashboard layouts and run the release checks.

## Cart and checkout follow-up

- [x] Share item photos, quantity controls, extended prices, coupons and totals across guest and buyer carts.
- [x] Open delivery and payment options from Buy now. Keep guest orders separate from account orders.
- [x] Test server-side price verification, stock reservation and Razorpay order creation with a mocked provider.
- [x] Check guest checkout, order access, mobile layouts and the release build.
- [ ] Exercise hosted Razorpay checkout with a configured test account.

## Open Air storefront

- [x] Inspect the supplied video and extract campaign and product frames.
- [x] Connect the seasonal catalog to PostgreSQL without replacing existing listings.
- [x] Build the Flipzon masthead, Shop menu, collections, lookbook, account and theme controls.
- [x] Verify visual layout, mobile navigation, prices, login, signup and shopping flows.

## Storefront branding

- [x] Remove sample labels from Flipzon pages, seller content and customer messages.
- [x] Keep test fixtures and simulated checkout out of default storefront startup.
- [x] Exclude uncharged orders from storefront sales figures and retain historical order details.
- [x] Check normal startup, public pages and checkout with the payment provider unavailable.

## City in Motion

- [x] Replace the previous models with a new Flipzon campaign and check the clothing against the catalog.
- [x] Build a new masthead, three campaign slides, four shoppable outfits, new brand copy and account art.
- [x] Verify day and night layouts, keyboard and touch interaction, product links and browser flows.
- [x] Run the isolated backend checks and rebuild the local storefront and source archive.

## Product previews and Razorpay

- [x] Give all 19 collection pieces distinct secondary photos and replace repeated marketplace crops.
- [x] Check hover, mouse exit, manual image switching and touch interaction.
- [x] Test the 19-item import twice with no duplicate inventory or sample credentials.
- [x] Pin migrations and application connections to the same isolated schema for verification.
- [x] Check signed and unsigned Render webhook responses and handle explicit order rejection.
- [x] Verify Supabase transaction pooling against the hosted collection without changing inventory.
- [x] Add a read-only Razorpay Orders check and a Render build identifier.
- [x] Limit automatic recent product updates to signed-in buyers.
- [ ] Complete a Razorpay Test Mode payment and verify delivery of a payment event.

## Catalog and shopping follow-up

- [x] Add 48 products with separate primary and detail photos and check repeat imports.
- [x] Keep product suggestions distinct and answer from store data on AI quota errors.
- [x] Save and remove guest and buyer wishlist items and merge picks at login.
- [x] Check seller draft, publish and archive behavior on buyer pages.
- [x] Add a regression check for first-attempt mail dispatch when database and application clocks differ.

## Pending payment cancellation

- [x] Add an owner-only cancellation action for unpaid guest and buyer reservations.
- [x] Check Razorpay status before stock release, including automatic expiry.
- [x] Protect captured payments and send late captures to review.
- [x] Cover repeated requests, cross-account access and checkout after cancellation in tests.
