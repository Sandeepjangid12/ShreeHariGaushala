// Real online payments (Razorpay): UPI apps (Google Pay, PhonePe, Paytm, BHIM...), cards, net banking, wallets.
// Flow: browser asks for an order -> Razorpay Checkout -> browser sends back the signed result -> server verifies
// the signature and only then marks the donation Paid. A webhook does the same if the donor closes the app mid-payment.
const config = require('./config');
const pay = require('./payments');
const mail = require('./mail');

const SUP = 'shriHariSupporters';
const lc = (s) => String(s || '').trim().toLowerCase();

module.exports = function payRoutes(db, app, { attach, limiters }) {
  async function findSupporter(match) {
    const rows = await db.items.list(SUP);
    for (const r of rows) if (match(r.data)) return r.data;
    return null;
  }
  const save = async (s) => { await db.items.put(SUP, String(s.id), s); await db.meta.bump(SUP); };

  // Marks a donation Paid (idempotent) and e-mails the final receipt once.
  async function settle(s, paymentId, orderId) {
    if (s.status === 'Paid') return s;
    const reused = (await db.items.list(SUP)).some((r) => r.data.status === 'Paid' && r.data.txnId === paymentId && String(r.data.id) !== String(s.id));
    if (reused) return null;
    const next = { ...s, status: 'Paid', paymentMode: 'Razorpay', txnId: paymentId, orderId: orderId || s.orderId, confirmedAt: new Date().toLocaleString('en-IN') };
    await save(next);
    sendFinalReceipt(next).catch(() => {});
    return next;
  }

  async function sendFinalReceipt(s) {
    if (!mail.enabled() || !s.email) return;
    const claimId = s.receiptId + ':final';
    if (!(await db.sent.claim(claimId))) return;
    const ok = await mail.send({ to: s.email, subject: 'आपकी सेवा रसीद — श्री हरि गौशाला', html: mail.receiptHtml(s, 'final') });
    if (!ok) { await db.sent.release(claimId); return; }
    await save({ ...s, emailSent: true });
  }

  const view = (s) => ({ id: s.id, status: s.status, receiptId: s.receiptId, txnId: s.txnId, paymentMode: s.paymentMode });

  // 1. Create an order for an existing donation record.
  app.post('/api/payments/order', limiters.write, attach, async (req, res, next) => {
    try {
      if (!pay.enabled()) return res.json({ ok: false, error: 'Online payment अभी चालू नहीं है — UPI QR से भुगतान करें' });
      const id = String((req.body || {}).supporterId || '');
      const s = id && await findSupporter((d) => String(d.id) === id);
      if (!s) return res.status(404).json({ ok: false, error: 'Donation नहीं मिला' });
      if (s.uid && s.uid !== req.actor.id && req.actor.role !== 'admin') return res.status(403).json({ ok: false, error: 'not allowed' });
      if (s.status === 'Paid') return res.json({ ok: false, error: 'यह donation पहले ही पूरा हो चुका है' });
      if (!['Pending', 'Awaiting', 'Failed'].includes(s.status)) return res.json({ ok: false, error: 'यह donation अब उपलब्ध नहीं है' });
      const amount = Number(s.amount);
      if (!(amount >= 1) || amount > 500000) return res.json({ ok: false, error: 'राशि ₹1 से ₹5,00,000 के बीच होनी चाहिए' });
      const order = await pay.createOrder({ amountRupees: amount, receipt: s.receiptId, notes: { supporterId: String(s.id), receiptId: s.receiptId || '' } });
      await save({ ...s, orderId: order.id, paymentMode: 'Razorpay' });
      res.json({ ok: true, orderId: order.id, amount: order.amount, currency: order.currency, keyId: config.razorpay.keyId });
    } catch (e) { console.error('[payments] order:', e.message); res.json({ ok: false, error: 'Payment शुरू नहीं हो सका, दोबारा कोशिश करें' }); }
  });

  // 2. The browser reports a finished payment; the signature proves it.
  app.post('/api/payments/verify', limiters.write, attach, async (req, res, next) => {
    try {
      const b = req.body || {};
      const id = String(b.supporterId || '');
      const s = id && await findSupporter((d) => String(d.id) === id);
      if (!s || !s.orderId || s.orderId !== b.razorpay_order_id) return res.status(400).json({ ok: false, error: 'invalid order' });
      if (!pay.verifyCheckoutSignature(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature)) {
        return res.status(400).json({ ok: false, error: 'Payment verify नहीं हो सका' });
      }
      // A valid Checkout signature alone is not proof that funds were captured. Confirm status,
      // currency and exact amount with Razorpay before writing Paid to the donation record.
      const captured = await pay.verifyRazorpayPayment(b.razorpay_payment_id, s.amount, fetch, b.razorpay_order_id);
      if (!captured) return res.status(402).json({ ok: false, error: 'Payment अभी captured नहीं हुआ है; कृपया थोड़ी देर बाद दोबारा जाँचें' });
      const done = await settle(s, b.razorpay_payment_id, b.razorpay_order_id);
      if (!done) return res.status(409).json({ ok: false, error: 'Payment पहले ही उपयोग हो चुका है' });
      res.json({ ok: true, supporter: view(done) });
    } catch (e) { next(e); }
  });

  // 3. Razorpay -> server (set the URL + secret in the Razorpay dashboard: Settings > Webhooks).
  app.post('/api/payments/webhook', async (req, res, next) => {
    try {
      if (!pay.verifyWebhookSignature(req.rawBody, req.headers['x-razorpay-signature'])) return res.status(400).json({ ok: false });
      const ev = req.body || {};
      if (ev.event === 'payment.captured' || ev.event === 'order.paid') {
        const p = ev.payload && ev.payload.payment && ev.payload.payment.entity;
        if (p && p.order_id && p.id) {
          const s = await findSupporter((d) => d.orderId === p.order_id);
          if (s && p.status === 'captured' && p.amount === Math.round(Number(s.amount) * 100) && p.currency === 'INR') await settle(s, p.id, p.order_id);
        }
      } else if (ev.event === 'payment.failed') {
        const p = ev.payload && ev.payload.payment && ev.payload.payment.entity;
        const s = p && p.order_id && await findSupporter((d) => d.orderId === p.order_id);
        if (s && ['Pending', 'Awaiting'].includes(s.status)) await save({ ...s, status: 'Failed' });
      }
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
};
