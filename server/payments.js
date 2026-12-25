const crypto = require('crypto');
const config = require('./config');

const API = 'https://api.razorpay.com/v1';
const authHeader = () => 'Basic ' + Buffer.from(config.razorpay.keyId + ':' + config.razorpay.keySecret).toString('base64');
const enabled = () => !!(config.razorpay.keyId && config.razorpay.keySecret);
const toPaise = (rupees) => Math.round(Number(rupees) * 100);

function safeEqualHex(a, b) {
  try {
    const x = Buffer.from(String(a), 'hex'), y = Buffer.from(String(b), 'hex');
    return x.length > 0 && x.length === y.length && crypto.timingSafeEqual(x, y);
  } catch (e) { return false; }
}
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

// Creates a Razorpay order for a fixed amount. The amount always comes from the server-side donation record.
async function createOrder({ amountRupees, receipt, notes }, fetchImpl = fetch) {
  if (!enabled()) throw new Error('razorpay not configured');
  const paise = toPaise(amountRupees);
  if (!(paise >= 100)) throw new Error('invalid amount');
  const r = await fetchImpl(API + '/orders', {
    method: 'POST',
    headers: { Authorization: authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: paise, currency: 'INR', receipt: String(receipt || '').slice(0, 40), notes: notes || {} }),
    signal: AbortSignal.timeout(10000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error((j.error && j.error.description) || 'order failed');
  return { id: j.id, amount: j.amount, currency: j.currency };
}

// Checkout returns order_id|payment_id signed with your key secret. Only Razorpay + this server can produce it.
function verifyCheckoutSignature(orderId, paymentId, signature) {
  if (!enabled() || typeof orderId !== 'string' || typeof paymentId !== 'string' || typeof signature !== 'string') return false;
  return safeEqualHex(hmac(config.razorpay.keySecret, orderId + '|' + paymentId), signature);
}

// Webhooks are signed with the separate webhook secret you set in the Razorpay dashboard.
function verifyWebhookSignature(rawBody, signature) {
  const secret = config.razorpay.webhookSecret;
  if (!secret || !rawBody || typeof signature !== 'string') return false;
  return safeEqualHex(hmac(secret, rawBody), signature);
}

// Fallback check: ask Razorpay directly whether this payment happened for the claimed amount.
async function verifyRazorpayPayment(paymentId, amountRupees, fetchImpl = fetch, expectedOrderId = '') {
  if (!enabled() || typeof paymentId !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(paymentId)) return false;
  const paise = toPaise(amountRupees);
  if (!(paise > 0)) return false;
  const auth = authHeader();
  try {
    const r = await fetchImpl(API + '/payments/' + paymentId, { headers: { Authorization: auth }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return false;
    const p = await r.json();
    if (p.amount !== paise || p.currency !== 'INR') return false;
    if (expectedOrderId && p.order_id !== expectedOrderId) return false;
    if (p.status === 'captured') return true;
    if (p.status === 'authorized') {
      const c = await fetchImpl(API + '/payments/' + paymentId + '/capture', {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: paise, currency: 'INR' }),
        signal: AbortSignal.timeout(10000),
      });
      return c.ok;
    }
    return false;
  } catch (e) {
    console.error('[razorpay] verify failed', e.message);
    return false;
  }
}

module.exports = { enabled, createOrder, verifyCheckoutSignature, verifyWebhookSignature, verifyRazorpayPayment };
