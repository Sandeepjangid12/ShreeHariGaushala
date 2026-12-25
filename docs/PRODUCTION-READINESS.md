# Shree Hari Gaushala — Production Readiness

This checklist is intended to prepare the existing website for deployment without redesigning the UI. It is not a statement that a live deployment has been approved or verified.

## Implemented in this source update

- Strict production configuration checks for JWT/admin secrets, MongoDB URI, HTTPS public URL and complete Razorpay credential configuration.
- Server-side Razorpay payment status/currency/amount/order confirmation after Checkout signature verification. Generic synced-store writes cannot mark Razorpay donations Paid; only the order-bound verification endpoint or signed webhook can do so.
- Timeout protection for Razorpay API calls.
- New account/change-password endpoints require at least 8 characters without changing the visual UI.
- No-store cache headers for API responses, a restrictive Permissions-Policy header, and a reduced 12 MB JSON body limit.
- Correct `TRUST_PROXY` parsing for boolean or numeric values.
- Clear startup error when the configured port is already in use.
- Graceful SIGINT/SIGTERM shutdown and database disconnect.
- MongoDB model initialization before accepting traffic.
- Added `npm run check` syntax-check command and a test case ensuring a signed but failed payment cannot become Paid.
- Existing client UI files have not been redesigned.

## Required before public launch

- [ ] Install dependencies in a clean environment and record a current `package-lock.json`.
- [ ] Run `npm run check`, `npm test`, `npm run e2e` and `npm audit`; resolve or explicitly assess every finding.
- [ ] Configure a managed MongoDB database with least-privilege credentials, network restrictions, backups and tested restoration.
- [ ] Set all production secrets in the host's secret manager; never commit `.env`.
- [ ] Deploy behind HTTPS and verify proxy/TLS configuration.
- [ ] Configure Razorpay live credentials and a webhook URL under the real HTTPS domain. Test captured, failed, delayed and duplicate webhook events.
- [ ] Confirm provider approval and legal/tax eligibility for the donation-only use case.
- [ ] Verify that only authorized admins can approve/reject manual UPI donations and manage records.
- [ ] Review all data-retention, donor privacy, account-deletion and receipt workflows.
- [ ] Review the current inline-script CSP exception. A strict Content Security Policy has not been enabled because it may break the existing compiled interface; introduce a nonce/hash-based policy in a separately tested change.
- [ ] Confirm SMTP/email provider configuration, bounce/failure handling and receipt delivery.
- [ ] Configure monitoring, alerting, incident response and a rollback procedure.

## Port already in use on macOS

Check the process listening on port 5001:

```bash
lsof -nP -iTCP:5001 -sTCP:LISTEN
```

Stop only the known old Gaushala Node process, or change `PORT` in `.env` to an unused port. Do not kill unrelated macOS system processes.
