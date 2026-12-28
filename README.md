# Flipzon

A local-first Indian marketplace with buyer, seller and admin experiences. Start with [the storefront](http://localhost:3000), [seller entry](http://localhost:3000/sell) or [sign in](http://localhost:3000/login). Use **localhost**, including in the browser. Mutating endpoints compare the browser origin to APP_URL.

[Day storefront](docs/open-air-day.png) · [Night storefront on mobile](docs/open-air-night.png) · [Collection](docs/open-air-shop.png)

## City in Motion

The [home page](http://localhost:3000/) opens a three-part campaign with swipe, keyboard and arrow controls. Choose a numbered outfit in Shop the look to see its pieces, prices and stock status. [Shop](http://localhost:3000/shop) includes Women, Men and Accessories with price and name sorting. [Lookbook](http://localhost:3000/lookbook) links outfits to product pages. [Discover](http://localhost:3000/discover) keeps the original carousel, category navigation, brands and store directory. Search and [All products](http://localhost:3000/products) cover the entire catalog.

The model portraits, campaign landscapes and accessories still life in `public/open-air` were created for Flipzon. See [campaign assets and prompts](docs/city-in-motion.md). The original catalog URL prefix is retained so existing listings and orders keep working. The product-only cutouts and two fabric or accessory detail images still come from the supplied recording. Before selling, replace those stills with approved product photos, check that the styled looks match the merchandise, and verify pricing, inventory, fit, materials and shipping.

The collection contains 67 distinct listings. Women has 28 pieces, Men has 26 and Accessories has 24. Some items belong to more than one collection. The 48 additions have original AI-generated catalog images and separate detail views. Prices and the initial five units per size are provisional. Review merchandise, availability, image accuracy and pricing before selling. The QA seed imports the collection into a separate local seller account.

## Shopping and seller updates

- Use the heart on a card or product page to save it. Guests can keep up to 75 picks for 60 days on their browser. The next verified buyer login merges available guest picks with that account. View and remove them at `/wishlist`.
- Products published by approved sellers appear in `/shop`. The buyer dashboard shows the four newest independent listings. For a specific tab, set the subcategory to Women, Men, Accessories or Unisex. The Accessories category also matches its shop tab. Drafts, archived products, blocked products and stores awaiting approval stay private.
- Savia uses the current catalog, budget and stock to suggest distinct products. It retrieves orders only for their owner. With no OpenAI access it can still show matches, answer store questions and summarize records. Free-form responses and generated copy need a funded OpenAI API project.

### Hosted test collection

Set `APP_URL` and `NEXTAUTH_URL` to the exact HTTPS origin of the Render service. Set `DATABASE_URL` for the application and `DIRECT_URL` for migrations, both pointing to the intended database. Use the service origin plus `/api/webhook` in Razorpay Test Mode. A signed empty event verifies the shared secret. It cannot establish that the account can create orders or that Razorpay sends events to this URL.

The explicit command `npx.cmd tsx scripts/publish-collection.ts --publish-for-testing` adds missing pieces from the 67-product collection. When starting with an empty catalog, it creates the two required categories, a default checkout policy and the Flipzon store with a non-login seller record. It does not import development passwords, customers or orders. Repeat runs preserve existing listings, stock and prices. Keep this command separate from Render startup. Before trading, assign the store to an approved seller who can receive notifications and fulfill orders. Confirm product images, stock levels, pricing and shipping settings first.

Flipzon automatically sets `pgbouncer=true` for Supabase transaction poolers on port 6543. Keep `DIRECT_URL` on a direct or session connection for migrations. To check a deployment, compare the `X-Flipzon-Revision` response header on the storefront with the first eight characters of the Git commit shown in Render.

The current payment integration accepts test keys only. A refusal to create an order releases the reservation. A timeout retains the reservation until expiry or reconciliation.

Run `npm run check:razorpay` in the service shell to check Orders API read access from the server without creating a purchase. It prints no order data or credentials. If it returns HTTP 400 with Access Denied, ask [Razorpay Support](https://razorpay.com/support/) to verify the account's [IP restrictions](https://razorpay.com/docs/errors/common) for Test Mode. Find the service's outbound addresses under [Connect → Outbound](https://render.com/docs/outbound-ip-addresses). A successful read still needs a separate test checkout and confirmation of delivery in the Razorpay webhook dashboard.

### Reopen the existing local showcase

If `.env` points to a different database, the following PowerShell commands select the existing local showcase for this session only. Use them on the original Flipzon workspace with its local cluster and compiled build. They leave `.env` unchanged.

```powershell
Set-Location C:\flipzon
$env:Path = (Resolve-Path '.local/runtime/node_modules/node-win-x64/bin').Path + ';' + $env:Path
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local.ps1
$env:DATABASE_URL = node -e "const d=require('dotenv').parse(require('fs').readFileSync('.env'));const u=new URL('postgresql://flipzon@127.0.0.1:55439/flipzon?schema=showcase');u.password=d.POSTGRES_PASSWORD;process.stdout.write(u.href)"
npm.cmd run storefront
```

## Windows quick start

Use Node 22.24 or compatible Node 22 LTS, npm 10 and PowerShell. From the workspace run

```powershell
Set-Location C:\flipzon
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows.ps1
```

This uses the machine-local Node 22 binary if present. It installs missing workspace PostgreSQL 18 binaries and dependencies, creates a local .env with random secrets only if absent, starts a private UTF-8 cluster on 127.0.0.1 port 55439, generates Prisma, applies migrations, initializes missing marketplace settings and categories, and runs Next on port 3000. It preserves existing records. The local cluster is for Windows x64 development. Do not run the quick start against a production database.

In a second PowerShell window run the worker periodically to send mail, reconcile payments, expire stock reservations and purge outdated tokens. One pass uses `npm.cmd run jobs`. For a local loop use

```powershell
Set-Location C:\flipzon
while ($true) { npm.cmd run jobs; Start-Sleep -Seconds 60 }
```

Stop each foreground command with Ctrl+C. Stop the workspace database when done with

```powershell
& .\.local\pg\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe -D .local/utf8 -m fast -w stop
```

After the production build you can run `npm.cmd run storefront` instead of the dev server and worker loop. It starts the compiled app on localhost port 3000 and runs the jobs every minute until the server exits. Stop that foreground command with Ctrl+C. The delivered workspace uses a separate showcase schema to keep QA orders out of the storefront.

## Docker alternative

Use a fresh checkout with Docker Desktop running Linux containers. The local cluster and Compose bind the same port. Use one at a time. The setup helper refuses to overwrite .env.

```powershell
if (!(Test-Path .env)) { node scripts/setup.cjs }
docker compose up -d --wait postgres
npm.cmd ci
npx.cmd prisma generate
npm.cmd run db
npm.cmd run seed
npm.cmd run dev -- -H 127.0.0.1
```

For development schema changes use `npx.cmd prisma migrate dev --name change_name` against a separate development database. The normal deploy command is `npm.cmd run db`. The migration checked into prisma/migrations includes database constraints. scripts/migrate.cjs was the one-time scaffold generator.

## Isolated testing

Normal startup leaves `DEMO=false`. The release verifier enables test fixtures only in its own local database schema. This includes the test payment path. All four fixture accounts use **Flipzon!Demo42**. Only the explicit loopback test seed creates them. Never promote this database to production.

| Sign-in email | Use |
| --- | --- |
| buyer@flipzon.test | Mira, saved address and sample orders |
| seller@flipzon.test | Cedar House |
| studio@flipzon.test | Kindred Studio |
| admin@flipzon.test | Operations console |

The test seed has 50 products in ten categories. Try an Orbit Mini and Cloud Wireless Headphones for a two-store order. COZY10 gives 10% off eligible baskets of at least ₹500. Reserve the order, use the explicitly labeled simulation, download a receipt and sign in as each seller to pack, ship and deliver their own part. Test a cancellation before shipment or a return after delivery. Operators reconcile refunds. No money changes hands in simulation. Test shipments, ratings, estimated earnings, fees and store contacts are sample data. The policy editor uses paise and basis points. Shipping is charged once to the first store by stable ID. Per-store discounts apply before tax and commission. The seller ledger includes allocated tax and shipping. Settlements are pending manual review.

The buyer [login form](http://localhost:3000/login) links to account creation. For email recovery, select Forgot password? and then Forgot email? or open [Recover your sign-in](http://localhost:3000/forgot-email). Request a new verification link from [Help](http://localhost:3000/help#Account). Buyer Google login requires a [configured OAuth client](docs/PROVIDERS.md).

## Account dashboards and storage

Signup opens the [buyer dashboard](http://localhost:3000/dashboard) or [seller dashboard](http://localhost:3000/seller/dashboard) directly. Until verification, this view offers public links and account setup instructions. Open the email link, confirm your address and sign in to unlock private data. A verified buyer sees recent orders and totals for their cart, wishlist and addresses. New sellers can complete store setup on their dashboard. Established sellers and administrators continue to their own workspaces. Signing in from a return request preserves the chosen purchase flow.

Flipzon persists accounts in the PostgreSQL database specified by DATABASE_URL using Prisma. Each user has a unique email, an account role and verification status. Password accounts store an Argon2 hash. Buyer purchases, saved items and addresses reference that account. Administrators can review registered users under [Admin → Users](http://localhost:3000/admin/users). The local database is kept separately from the source archive.

New password accounts require email verification. Each new account gets one personalized greeting. Verification comes in a separate message. For real delivery, set `RESEND_API_KEY` and `EMAIL_FROM` using the [provider setup](docs/PROVIDERS.md) and restart the app and worker. If you signed up before configuring email and are still unverified, [request a fresh verification link](http://localhost:3000/verify-email) to also receive your original unsent greeting.

The storefront needs a mail provider for delivery. The isolated test environment saves messages locally when no mail credentials are configured. Read them from a private terminal using the signup address. Open the whole link including its fragment, then confirm on the page. Never share these links or logs.

```powershell
npx.cmd tsx scripts/inbox.ts person@example.test
```

The same inbox works for password and alternate-email recovery. The latter requires a previously verified alternate and shows a masked hint after a successful reset. No SMS adapter. Without an established method, staff must verify ownership through the registered inbox. No identity bypass is available. Password changes invalidate prior JWT sessions using a database version. The sign-in warning compares browser user agents, so identical browser builds can share a fingerprint.

## Customer support

- [Contact](http://localhost:3000/contact) shows creator Kajal Dwivedi and the public email flipzon@gmail.com. The email link opens the visitor’s email app. The form stores a message in Flipzon and gives the visitor a reference. Submitting a form does not send email.
- Sign in as an administrator and open [Support](http://localhost:3000/admin/support) to review messages, reply in your email app and mark requests resolved. Keep real customer details out of shared demo accounts.
- [Help](http://localhost:3000/help) covers account management, orders, returns, payments and selling. The [return policy](http://localhost:3000/returns) uses the number of days set in Admin → Settings.
- Sign in as a buyer through [Return a purchase](http://localhost:3000/returns/purchases). Each request covers every item from one seller shipment. Check the deadline in IST, enter the reason and submit once. A seller marks the goods returned on receipt, then an admin reviews the refund. Handover is coordinated manually.

## Verify a release

Start only PostgreSQL, with .env set up as above. Run in a fresh checkout or stop Next first. The verifier uses a new timestamped PostgreSQL schema, disables external providers for the child processes and starts the production server on loopback port 3107. Keep that port free. It retains the QA schema for diagnosis and shuts down its own server. Existing storefront data stays separate.

```powershell
npm.cmd ci
npx.cmd prisma generate
npx.cmd playwright install chromium --only-shell
node scripts/verify.cjs
npm.cmd audit
```

The verifier runs migrations, seed, ESLint, strict TypeScript, Vitest, the worker, production build, secret scan, then Playwright. Individual commands are `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd run start -- -H 127.0.0.1` and, in a separate shell with the same environment, `npm.cmd run e2e`. Standalone tests write data, so run them on an expendable local test database only. Screenshots are under .local. Tracing is opt-in with TRACE=1 because trace files can include session and verification data. Keep these private.

## Architecture and deployment

Next.js App Router renders storefront and role pages. The catch-all dispatcher delegates to src/features. Client controls handle motion, galleries, forms, charts, theme and chat. Styling uses Tailwind 4, semantic CSS, Radix dialogs, Lucide, local DM Sans and DM Serif Display. The app uses custom components with Radix primitives. The 54 source scenes and product photos are original generated project assets. WebP files include cropped detail views. The included assets are illustrative. Replace them with authorized, SKU-accurate photographs before selling real goods.

The [cart](http://localhost:3000/cart) shows product pictures, quantities, line totals and a server-priced order summary. Buy now opens delivery and payment options. Buyers can use a saved address. Guests enter a delivery address and email without creating an account. The browser keeps an HTTP-only guest key for up to 60 days. Guest orders, receipts and returns are available in that browser while signed out. Clearing cookies ends access. Matching an existing email never links orders to a registered account.

Apply the guest checkout migration with `npx.cmd prisma migrate deploy` and regenerate the Prisma client with `npx.cmd prisma generate` before rebuilding an existing install. With all three Razorpay test credentials configured, the hosted checkout lists the enabled methods. The storefront disables payments if the required credentials are missing. Test fixtures can simulate an order only with the local test setting enabled.

NextAuth v4 uses JWT cookies and Argon2id credentials. Server reads validate the current account and session version. APIs resolve ownership from server state. Prisma/PostgreSQL hold accounts, carts, sellers, immutable line snapshots, fulfillment events, payment events, ledger, reviews, outbox, chats and audits. Reservation reduces available stock atomically. Failed or ambiguous provider calls remain pending for reconciliation. Run the worker at least every minute and alert on overdue reservations or exhausted delivery attempts. Background work requires a scheduler in deployment.

See [provider configuration](docs/PROVIDERS.md), [the checklist](IMPLEMENTATION_PLAN.md) and [evidence and limitations](PROGRESS.md). For a private staging deployment use a fresh database, HTTPS, DEMO=false, a strong independent AUTH_SECRET, matching APP_URL and NEXTAUTH_URL with no trailing slash, and a trusted reverse proxy that replaces x-real-ip. Provide secrets at build and runtime. Run npm ci, Prisma generation, migrate deploy, build and start. Use a persistent Node host and managed PostgreSQL with backups. Never run the demo seed there.

To provision an admin, register a fresh verified buyer using an operator-controlled email, then run `npx.cmd tsx scripts/admin.ts operator@example.com` from a restricted server terminal with DEMO=false. Use an unused account with no cart, purchases or recovery address. Sign in again. In Settings save reviewed fee, tax, shipping, settlement, banner and return values. Create categories and approve sellers. No public endpoint assigns admin. Audit sensitive changes and restrict access to the database and worker.

Before public use arrange tax and invoice review, KYC, consumer policy, privacy and retention, secure real email, provider approval, inventory and return procedures, dispute handling, independent security review and load testing. Test keys only are accepted. Live settlements, carrier integrations and legally reviewed tax invoices are outside the current implementation.

## Troubleshooting

- If PostgreSQL is unavailable, rerun scripts/local.ps1 or start the Compose service. Check .local/utf8.log and port 55439. Keep POSTGRES_PASSWORD and DATABASE_URL consistent with the initialized database.
- If the app rejects a form, verify the browser origin, APP_URL and NEXTAUTH_URL match exactly. Restart after environment changes.
- If Windows locks Prisma files, close this app’s dev server before regenerating or reinstalling. If Next reports a missing module after interrupted installation, rerun npm ci.
- In the cart, checkout or order details, choose **Cancel payment** and confirm to release an unpaid reservation. The items stay in the cart for a new checkout. Flipzon checks the Razorpay order first. If Razorpay is processing a payment or its status is unavailable, wait and recheck the same order. Keep the worker running for background expiry. The open cart also requests a server check when the 15-minute hold ends. A late capture after cancellation or expiry goes to operator review.
- If email does not arrive, check the local inbox or the Resend dashboard and worker state. Do not change AUTH_SECRET while mail is queued. The outbox encryption key depends on it.
