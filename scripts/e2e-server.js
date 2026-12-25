// Starts the app in memory with a FAKE Razorpay (no network, no real money) so scripts/e2e.js can test the pay flow.
process.env.USE_MEMORY_DB = '1';
process.env.JWT_SECRET = 'e2e';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@test.com';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'adminpass1';
process.env.RAZORPAY_KEY_ID = 'rzp_test_e2e';
process.env.RAZORPAY_KEY_SECRET = 'e2e_secret';
process.env.PORT = process.env.PORT || '5055';
const realFetch = global.fetch;
global.fetch = async (url, opt) => {
  if (String(url).startsWith('https://api.razorpay.com/v1/orders')) {
    const b = JSON.parse(opt.body);
    return { ok: true, json: async () => ({ id: 'order_E2E' + Date.now(), amount: b.amount, currency: b.currency }) };
  }
  return realFetch(url, opt);
};
const { createApp } = require('../server/index.js');
const createDb = require('../server/db');
(async () => {
  const db = createDb(); await db.connect();
  const app = await createApp(db);
  app.listen(Number(process.env.PORT), () => console.log('e2e server (fake Razorpay) on :' + process.env.PORT));
})();
