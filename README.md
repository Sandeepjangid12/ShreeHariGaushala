# श्री हरि गौशाला — MERN website

Your original single-file frontend, now backed by a real server and database.

| Layer | What |
|---|---|
| **M**ongoDB | users, posts, gallery, supporters (donations), news, team, notifications, logs, settings (`server/db/mongo.js`, Mongoose) |
| **E**xpress | REST API, JWT auth, role rules (guest / user / admin), rate limits (`server/`) |
| **R**eact | your exact UI, compiled (`client/index.html` + `client/assets/*`) with `client/sync.js` connecting it to the API |
| **N**ode | runs it all and serves the React app |

## Run it (easiest)
Windows: double-click **start-windows.bat**. Mac/Linux: run `./start-mac-linux.sh`. It installs everything and starts the site at http://localhost:5000 (admin: `admin@gaushala.com` / `Admin@12345`, change it in the Admin panel).

## Run it (manual)

```bash
cp .env.example .env      # set MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm start                 # http://localhost:5000
```

No MongoDB yet? `npm run demo` runs everything in memory (data is lost on restart).
With Docker: `cp .env.example .env && docker compose up --build`.

**Admin:** click *Admin Login* in the footer and use `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`
(you can change them later inside the Admin panel). In production the server refuses to start without them.

## Pages & navigation (gallery page, profile page, mobile drawer)
* **Gallery:** the home page shows a 4-item preview with a *View all photos & videos* button. `#/gallery` is a full page with All / Photos / Videos tabs and a full-screen viewer (swipe, arrow keys, video playback).
* **Profile:** clicking the user name in the navbar opens its own page (`#/profile`) — no dropdown, no popup.
* **Phones/tablets (up to 1100px):** the menu is a side drawer; tapping anywhere outside it, picking a link, or pressing Esc closes it.
* **Committee:** public page = department sidebar + search, department header, member rows with number, Call and WhatsApp. Admin → Community = the same department sidebar with a member-card manager (search, add, edit, delete, export, reset). On phones the admin sidebar becomes a left icon rail; tap an icon to open that section.
* **Profile page:** left card = round photo + details; right card = tabs (Update, Profile, My posts, Receipts, Password). The Update tab saves name, mobile, village/city, address and "about" to the database (`POST /api/auth/profile`, read back with `GET /api/auth/me`; new User fields in `server/db/mongo.js`).
* **Look & spacing pass** (`scripts/pages/spacing.css`, `admin.css`): one content width on every section, 16px phone gutters, a clean hero (blurred backdrop + framed poster banner), tablet layouts, aligned social icons, and an admin panel whose logo and top bar fit phones.
* Source lives in `scripts/pages/` and is built into `client/index.html` by `python3 scripts/apply_pages.py` (already applied; it always starts from `scripts/pages/original-index.html`).

## Real payments + Play Store
See **[docs/GO-LIVE.md](docs/GO-LIVE.md)** for the full step-by-step: Razorpay KYC and keys, hosting, building the Android app, and Play Store publishing.

## Payments and e-mail (both optional)

* **Razorpay (UPI apps, cards, net banking, wallets):** set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. The server creates the order with the amount from its own record and only marks a donation *Paid* after verifying Razorpay's signature (or webhook), so a browser cannot mark itself paid.
  Without keys, donors use the UPI QR flow and the admin confirms the UTR in the dashboard.
* **E-mail receipts + contact form:** set `SMTP_HOST/PORT/USER/PASS` (Gmail: use an App Password). This replaces EmailJS.

## Rules enforced by the server

* Public: posts, gallery, news, team, QR/UPI, and *confirmed* supporters (mobile masked, e-mail hidden).
* Logged-in users: post, comment, like (per user), edit/delete their own posts, see only their own donations and notifications.
* Admin only: gallery, news, team, QR/UPI, users (block/delete), logs, approving donations, contact messages (`GET /api/admin/messages`).

## Tests

```bash
npm test                                   # 17 API tests (in-memory DB, no Mongo needed)
npx playwright install chromium            # once
node scripts/e2e-server.js                 # terminal 1: app with a fake Razorpay on :5055
E2E_FAKE_RAZORPAY=1 BASE=http://localhost:5055 npm run e2e   # terminal 2: browser test
```

## Layout

```
server/   index.js (app) · auth.js · store.js (data rules) · payments.js · mail.js · db/{mongo,memory}.js · test/
client/   index.html (your app) · sync.js (API bridge) · manifest.webmanifest · sw.js · privacy.html · delete-account.html · icons/ · assets/
scripts/  build_client.py (how client/ was generated from your HTML) · e2e.js · e2e-server.js (fake Razorpay for tests)
docs/     GO-LIVE.md
```


## Production hardening notes

- Keep the existing client UI and design files unchanged when deploying. The production work is focused on server configuration, payment verification and operations.
- `NODE_ENV=production` now rejects missing/placeholder JWT and admin secrets, a localhost MongoDB URI, partial Razorpay credentials, and non-HTTPS `PUBLIC_URL`.
- Razorpay Checkout verification now checks the provider-side payment status, INR currency, exact stored donation amount and matching Razorpay order before marking the donation paid. Generic store writes cannot mark Razorpay donations Paid; configure a webhook secret and the `payment.captured` webhook in Razorpay Dashboard.
- The server reports a clear message if the configured port is already occupied and closes the database connection on SIGINT/SIGTERM.
- New signups and password changes require at least 8 characters; existing accounts can still log in with their current password until they change it.
- Run `npm run check` for JavaScript syntax checks and `npm test` for the API test suite. A successful syntax check alone is not a production certification.

### Before going live

1. Set `NODE_ENV=production`, `MONGODB_URI`, a unique random `JWT_SECRET` (at least 32 characters), and a unique `ADMIN_PASSWORD` (at least 12 characters). Never use the example values.
2. Set `PORT` to the port provided by your hosting platform; do not assume port 5000 or 5001 is free on your laptop.
3. Set `PUBLIC_URL` to your real HTTPS domain.
4. If enabling Razorpay, configure all three values: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Keep secret values only on the server.
5. Configure SMTP credentials if receipts/contact emails are required. Use an email provider's app password where applicable.
6. Run `npm install`, `npm run check`, `npm test`, and `npm run e2e`; inspect dependency audit results with `npm audit`.
7. Verify admin login, guest donation, captured/failed payments, duplicate webhooks, contact form, receipt delivery, privacy/delete-account pages and mobile UI on the deployed HTTPS domain.
8. Configure database backups and test restoring one. Configure monitoring and alerts for server errors and failed payments.

The repository's `client/index.html` contains the current compiled React interface and inline scripts. It is intentionally preserved to avoid changing the UI. Content Security Policy is not yet enforced because doing so safely requires migrating the inline scripts to a nonce/hash-based policy and validating all required third-party origins. Treat that as a remaining security task before claiming a strict CSP posture.
