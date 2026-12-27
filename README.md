# Massage Shop Cashier System

A web-based workspace for a single massage shop, designed for a shared iPad and usable on phones and desktop computers. It brings staff attendance, sales, payment records, service timers, receipts, and reports into one place.

The interface supports instant Chinese–English switching and remembers the language on each device. English labels use simple wording, with Chinese hints for selected terms.

## Features

### Sales and services

- Create a sale by choosing a service, duration, staff member, and optional extras.
- Record cash, card, transfer, or split payments. Payment amounts must match the final price.
- Fill the full amount with one tap on Cash or Card, while keeping all payment amounts editable.
- Adjust a price with a required reason.
- Start the service automatically when payment is confirmed.
- Pause and resume the countdown, or finish a service early. Paused services keep the staff member occupied; finished services make them available again.
- Preserve timers across page refreshes using server-saved timestamps.
- Prevent a staff member from taking two services at once.

Payments are recorded manually. The app does not charge bank cards, initiate transfers, or send refunds. Record a refund only after returning the money through cash, your card terminal, or your bank.

### Staff and daily operation

- Add staff by name, with no individual password needed for clocking in on the shared device.
- Clock staff in or out, and undo an incorrect clock-in if no sale is linked to it.
- View available, busy, and paused staff on the home page.
- Close the day after all services finish, automatically clocking out staff still at work.
- Reopen the day and let returning staff use Back to work.

### Reports and order history

- View sales and payment totals for a day, week, month, half-year, or year.
- View each staff member's sales totals and daily breakdown.
- See daily sales line charts in weekly and monthly views, including zero-sales days.
- Export sales as CSV for spreadsheet use.
- Void a sale through a compact icon, with a mandatory reason. The original order, payment details, service state, void time, and acting account remain recorded.
- Exclude voided sales from revenue, staff sales, payment summaries, and charts. Voiding does not refund money or stop a service.
- Void historical or closed-day sales without reopening the day.

The app does **not** calculate wages, commission, guaranteed pay, or payroll. The owner handles staff pay outside the system.

### Refunds

- Use the compact refund icon next to an order to record a full or partial refund.
- Enter the amount, return method, and a mandatory reason, then confirm that the money has already been returned outside the app.
- Preserve the original order and payment details, with a separate refund history containing amount, method, reason, time, and acting account.
- Prevent duplicate submissions and refunds above the remaining original amount.
- Allow refunds on historical and closed-day orders. Refunds adjust the original sale date's net revenue and staff sales, while retaining the actual refund date in the audit history.
- Subtract refunds from the payment method used to return the money. A method's net amount can be negative when the return method differs from the original payment method.
- Do not combine voids and refunds: voided orders cannot be refunded, and refunded orders cannot be voided.
- Keep services running or paused as before; recording a refund does not change service timers.
- Include refund records in English receipts, CSV exports, and full backups, with a safety copy before recording each refund.

### Receipts

- View, print, and reprint receipts through the browser.
- Use English receipt labels regardless of the interface language. Custom shop, staff, and service names remain as entered.
- Mark receipts for voided sales while retaining the original payment record.

Receipts are not tax invoices. Printer compatibility and paper layout still need to be tested with the shop's actual hardware.

### Backups and recovery

- Download a full JSON backup containing shop settings, staff, prices, attendance, orders, and service timers.
- Keep the latest 30 server safety copies, created before the first change each day, before closing, before voiding, before recording a refund, and before restoring.
- Preview a backup before restoring it. Restoration requires the shop password and the confirmation text `RESTORE`.
- Validate backup format, shop identity, checksum, records, and financial amounts.
- Preserve a pre-restore safety copy and reject a restore if another device has updated the records.
- Access backup tools from a compact, collapsed section at the bottom of Settings.

A restore **replaces** current business records; it does not merge them. CSV exports are for viewing, not for restoring the app.

Downloads go to the device currently using the website. Saving a computer copy requires downloading from that computer; continuous automatic synchronization to a local computer is not configured. Server safety copies share the primary cloud database and do not replace an independent backup. Downloaded backups are unencrypted and should be kept private.

## Technology

- React 19 and Vinext, using Next.js-style application routes
- Cloudflare Workers for server-side requests
- Cloudflare D1 for persistent business records and login sessions
- Recharts for sales charts
- Zod for backup validation
- Drizzle for database schema and migrations
- Node.js tests for business rules, authentication, backups, persistence, and reporting

Money is stored as integer cents. Database writes use atomic batches and revision checks to prevent concurrent pages from overwriting newer records.

## Local development

Use Node.js 24 and npm. Run these commands from the project root:

```sh
npm run install:ci
npm test
npm run typecheck
npm run build
```

The build creates `dist/server/wrangler.json`. For a new local database, apply the migrations in order, once each:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_white_ogun.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_flowery_toad_men.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_spooky_magdalene.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0003_far_tomas.sql
```

Configure the login variables below, then start the built preview:

```sh
npm start
```

Open the local URL printed in the terminal. For continued development, `npm run dev` uses the same local database storage. Local preview data is separate from production data.

### Login configuration

Set these server-side variables:

| Variable | Purpose |
| --- | --- |
| `SHOP_LOGIN_USERNAME` | The shared shop account name |
| `SHOP_LOGIN_PASSWORD_HASH` | A salted password verifier generated by `passwordVerifier()` in `lib/shop-auth.mjs` |

Production values belong in Sites runtime secrets. Local development uses an ignored `.dev.vars` file; the built Wrangler preview reads `dist/server/.dev.vars`. Never commit real passwords, password verifiers, session tokens, database files, or business backups.

The password verifier uses PBKDF2-SHA256 with a random salt. Login sessions expire after 12 hours, use HttpOnly and SameSite=Strict cookies with Secure enabled over HTTPS, and are revoked server-side on logout. The server stores session-token digests rather than the browser's raw token. Login attempts are rate-limited.

## Hosting, data, and access

The existing deployment is hosted through Sites with a D1 binding named `DB`, declared in `.openai/hosting.json`. A public GitHub repository makes the source code visible; it does not make the deployed shop website or its database public.

The current site has platform-level private access plus a shared shop login. Separate owner, manager, and staff permissions are not implemented. Business records are stored in the cloud, not solely in browser storage. Internet access is required to save changes.

Deployment uses the Sites build, source synchronization, and publication workflow. Local test databases, runtime secrets, and business-data exports must stay outside deployment archives and Git history.

## Business rules and current limits

- Currency: AUD. Business dates and times: `Australia/Sydney`.
- Weeks run Monday–Sunday. Months and years use calendar periods; half-years are January–June and July–December.
- Each sale contains one service assigned to one staff member.
- New services and resumed countdowns cannot extend past midnight under the current rules.
- Active, paused, and legacy waiting services must finish before closing.
- Legacy paid-but-not-started orders can still be started manually.
- Voiding adjusts reporting only; it retains the original payment record and does not perform a refund.
- Staff deactivation, service extensions, daily cash reconciliation, and comprehensive role permissions remain future work.
- Reports currently load the full shop dataset; larger installations will need date-based queries and pagination.

## Additional documentation

The following documents are in Chinese. Older requirements describe the original scope; later dated updates and the current implementation take precedence.

- [Original requirements](docs/需求说明-v1.md)
- [Implementation rules and acceptance notes](docs/实现口径与验收.md)
- [Chinese–English language switching](docs/中英文切换.md)
- [Shop login](docs/门店登录.md)
- [Data backups and recovery](docs/数据备份与恢复.md)

Original requirements: October 18, 2026. README updated: November 16, 2026.


## Connected appointments

The cashier's **Bookings** page and the customer booking website use the booking Site's existing D1 `bookings` table. Staff can add, list and cancel bookings. Public APIs return available times and the submitted booking receipt only; customer names and phone numbers require owner identity or the server-only integration key. The cashier proxy also requires a valid shop login. Cancellation retains the record and frees the time. Creating a booking does not create a paid sale.

Runtime secret `BOOKING_LINK_KEY` must match on both Sites. The cashier optionally uses `BOOKING_PLATFORM_TOKEN` for platform service access. Neither secret belongs in client code, source control, exports or backups. Existing shop login secrets are unchanged.

Appointments stay in the booking Site database and are separate from cashier backup/restore. Use **Bookings → Booking data → Download bookings** for a complete appointment JSON export, including cancelled bookings. The original owner dashboard at `/manage` remains restricted to the studio owner. The booking site's hours, 28-day horizon and one-customer capacity are unchanged. Service names, duration choices, prices and extras now come directly from cashier Settings.


### Service menu synchronization

Serenity Massage Studio's booking website reads `/api/booking-catalog`, a public, menu-only endpoint. Every duration and extra-charge option in Settings appears on the booking site. Customer and staff menus refresh every 30 seconds; opening or reloading reads current settings. Menu edits require a fresh price review before a new appointment is confirmed. Existing appointment titles, selected extras, durations and prices remain as originally confirmed. Custom names are shown as entered.

The endpoint never publishes attendance, staff, sales, payment records, customer records or login settings. Booking data remains in the booking Site's database.


## Simple cashier interface

Home and New sale are now one **Checkout** screen. Staff availability and running timers appear above the service, duration, staff and payment controls. The six navigation buttons keep their text labels at tablet and phone sizes. Larger text and touch targets, stronger contrast and a plain layout replace decorative cards, slogans and setup commentary.

Cash/Card shortcuts and editable payment amounts remain available. Price edits are under **Change price** and still require a reason. Payment confirmation, service pause/resume/finish, voids, refunds, English-only receipts, reports, bilingual controls, appointments and collapsed backups retain their existing business behavior. No database migration or changes to saved records are needed for this interface update.
