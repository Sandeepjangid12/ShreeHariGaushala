# Go live: real payments + Play Store

Order of work: **A. Razorpay account → B. Host the site on HTTPS → C. Turn on payments → D. Build the Android app → E. Publish on Play Store.**
Everything in the code is already done; these steps need *your* accounts, documents and domain.

## 0. Payment options donors see (read this first)
The donate screen has two real ways to pay:

1. **UPI app buttons — PhonePe, Google Pay, Paytm, BHIM/any UPI app** (works today, no gateway needed).
   Tapping a button opens that app on the donor's phone with your UPI ID and the amount already filled in. Money goes straight to your bank account.
   Because no gateway is involved, the donor then types the UTR number and the **admin confirms it** in the Admin panel (Supporters). This works only on a phone with the app installed.
   The site ships with the UPI ID `6378716546@ybl` and its PhonePe QR. To change them later: log in as admin → Admin panel → UPI / QR settings.
   Use the UPI ID of a bank account in the trust's name; a business/merchant UPI QR from your bank is more reliable than a personal ID (some apps limit payments to personal IDs).
2. **Razorpay button — automatic confirmation** (appears only after you set live Razorpay keys, sections A and C below).
   The donor chooses PhonePe / Google Pay / Paytm / other UPI app, card, net banking or wallet on Razorpay's screen. The donation becomes **Paid automatically**, with no UTR and no admin step.

---
## A. Razorpay (real money: Google Pay, PhonePe, Paytm, BHIM, Slice/other UPI apps, cards, net banking, wallets)

The site uses **Razorpay Checkout**. On a phone it automatically lists the UPI apps installed on that phone
(Google Pay, PhonePe, Paytm, etc.) plus QR/UPI-ID, cards, net banking and wallets. Money goes straight to your bank account.

1. Create an account at razorpay.com and complete **KYC** (Activation). For a gaushala/trust choose the donation/NGO category.
   Typical documents: trust/society registration, PAN of the trust, bank account in the trust's name, authorised signatory ID,
   and 12A / 80G certificates if you have them. Razorpay decides approval; this takes a few days.
2. In the Dashboard open **Payment Methods** and make sure **UPI** (and cards/net banking if you want them) are enabled.
3. Add your website domain under **Settings → Website & App Settings**, if Razorpay asks for it.
4. Generate **Live API keys** (Settings → API Keys). Keep the *Key Secret* private.
5. Create a webhook: **Settings → Webhooks → Add**
   * URL: `https://YOUR-DOMAIN/api/payments/webhook`
   * Secret: any long random text (this is `RAZORPAY_WEBHOOK_SECRET`)
   * Events: `payment.captured`, `payment.failed`, `order.paid`
   The webhook marks a donation as Paid even if the donor closes the app right after paying.

Start with **Test keys** (`rzp_test_...`): use Razorpay's test UPI ID `success@razorpay` to try a full payment with no real money, then switch to Live keys.

## B. Host the site (needs HTTPS and a domain)
Any Node host works (Render, Railway, a VPS with Docker). Use MongoDB Atlas for the database.
1. Push this folder to GitHub, create a *Web Service* on Render/Railway, build `npm install`, start `npm start`.
2. Set the environment variables from `.env.example` on the host (never commit `.env`).
   Required: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PUBLIC_URL`.
   Behind a proxy (Render/Railway/nginx) also set `TRUST_PROXY=1`.
3. Point your domain at it (HTTPS is automatic on these hosts).
4. Uploads (photos/videos) are stored in MongoDB, so no disk is needed.

## C. Turn payments on
Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` and redeploy.
Check: open the site → *सेवा में सहयोग दें* → fill the form → **Razorpay से भुगतान करें**. With test keys use `success@razorpay`.
After paying, the donation shows as **Paid** in the Admin dashboard and the donor can download the receipt.
If keys are missing the site keeps working with the UPI-QR + admin-confirm flow.
Also set SMTP variables if you want the receipt e-mailed automatically.

## D. Build the Android app (Trusted Web Activity)
The Play Store app is a thin wrapper that opens your website full-screen (no browser bar). Payments, login and everything else work exactly as on the website, and updates to the site reach the app instantly.

Needs on your computer: Node 18+, **JDK 17**, and the Android SDK (Bubblewrap downloads these for you when asked).

```bash
npm i -g @bubblewrap/cli
mkdir android-app && cd android-app
bubblewrap init --manifest https://YOUR-DOMAIN/manifest.webmanifest
```
Answer the prompts: package name `in.shriharigaushala.app` (must match `ANDROID_PACKAGE`; pick your own and keep it forever),
app name `श्री हरि गौशाला`, and let it create a **signing key** (back up the `.keystore` file and its passwords: losing it blocks updates).
```bash
bubblewrap build        # creates app-release-bundle.aab  (upload this to Play) and app-release-signed.apk (to test on a phone)
```
Test on your phone: `adb install app-release-signed.apk` (or copy the APK to the phone).

**Remove the browser bar (Digital Asset Links):**
1. Get the SHA-256 fingerprint: run `bubblewrap fingerprint list`, or after uploading to Play use **Play Console → Setup → App signing → "App signing key certificate" SHA-256** (use *this* one for the Play version; add both if unsure, comma separated).
2. Put it in `ANDROID_SHA256_FINGERPRINTS` on the host and redeploy.
3. Check `https://YOUR-DOMAIN/.well-known/assetlinks.json` shows your package and fingerprint.

## E. Publish on Google Play
1. Create a **Play Console developer account** (one-time US$25 fee, identity verification). Choose *Organization* if the gaushala is a registered body (needs a D-U-N-S number).
2. **New personal accounts** (created after 13 Nov 2023) must first run a **closed test with at least 12 testers opted in for 14 days** before production access. Organization accounts are listed separately by Google; check the current rule in Play Console.
3. Create the app → upload the `.aab` → fill the store listing (Hindi/English description, screenshots, 512×512 icon: `client/icons/icon-512.png`, feature graphic 1024×500).
4. Required forms:
   * **Privacy policy URL:** `https://YOUR-DOMAIN/privacy`
   * **Data safety:** declare name, email, phone number, address, payment info (handled by Razorpay, not stored by you), photos/videos, user content. Data is encrypted in transit; users can request deletion.
   * **Account deletion:** URL `https://YOUR-DOMAIN/delete-account`.
   * **Content rating** questionnaire, **target audience** (18+ is simplest), **ads**: No.
5. **Payments policy:** Google's policy lists *tax-exempt donations* among payments that must **not** use Play Billing, so Razorpay is allowed for donations. Declare the app as a donation/charity app if asked, and keep your 12A/80G status ready as proof.
   (Policy text: support.google.com/googleplay/android-developer/answer/9858738)
6. Submit for review (usually a few days). Keep `targetSdkVersion` current (Bubblewrap does this when you re-run `bubblewrap update` before each new release).

## Before you launch: checklist
- [ ] Replace the placeholder phone and address in the *संपर्क* section of the site (they still say `XXXXXXXXXX`).
- [ ] Change the admin password in the Admin panel after first login.
- [ ] Update the contact email in `client/privacy.html` if it is not `shriharigaushala8@gmail.com`.
- [ ] One real ₹1 payment end to end with Live keys, then check the Razorpay dashboard and the receipt.
- [ ] Take a MongoDB backup schedule on Atlas.
