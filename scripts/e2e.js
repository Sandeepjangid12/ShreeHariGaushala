// Browser end-to-end test. Needs a running server (USE_MEMORY_DB=1 is fine) and `npm i -D playwright`.
//   BASE=http://localhost:5000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/e2e.js
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5000';
const AEMAIL = process.env.ADMIN_EMAIL || 'admin@test.com';
const APASS = process.env.ADMIN_PASSWORD || 'adminpass1';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const api = async (path, token, method = 'GET', body) => (await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined })).json();

(async () => {
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const mk = async () => { const c = await b.newContext({ viewport: { width: 1280, height: 900 } }); const p = await c.newPage(); p.on('pageerror', (e) => { console.log('PAGEERROR', e.message); process.exitCode = 1; }); return p; };
  const uniq = Date.now().toString().slice(-6);

  // 1. visitor signs up, posts, reloads
  const A = await mk(); await A.goto(BASE); await A.waitForTimeout(600);
  await A.click('text=Join Us'); await A.waitForTimeout(300);
  await A.fill('.modal input[placeholder="पूरा नाम"]', 'सीता देवी');
  await A.fill('.modal input[type=email]', `seeta${uniq}@example.com`);
  await A.fill('.modal input[type=password]', 'secret123');
  await A.click('text=Create account'); await A.waitForTimeout(1200);
  await A.fill('.composer textarea', 'आज गौशाला में चारा सेवा हुई 🐄 ' + uniq);
  await A.click('.composer .primary-btn'); await A.waitForTimeout(1500);
  let posts = (await api('/api/store?keys=shriHariPosts')).data.shriHariPosts;
  ok(posts.some((p) => p.text.includes(uniq)), 'post saved on the server');
  await A.reload(); await A.waitForTimeout(800);
  ok(await A.isVisible('text=' + uniq), 'post visible after reload');

  // 2. another visitor sees it
  const B = await mk(); await B.goto(BASE); await B.waitForTimeout(800);
  ok(await B.isVisible('text=' + uniq), 'other visitor sees the post');

  // 3. guest donates via UPI QR and submits UTR
  const G = await mk(); await G.goto(BASE); await G.waitForTimeout(800);
  await G.click('text=🙏 सेवा में सहयोग दें'); await G.waitForTimeout(400);
  await G.fill('.modal input[placeholder="पूरा नाम"]', 'राम शर्मा ' + uniq);
  await G.fill('.modal input[placeholder="10 digit mobile"]', '9876543210');
  await G.fill('.modal input[placeholder="your@email.com"]', `ram${uniq}@example.com`);
  await G.fill('.modal input[placeholder="गाँव / शहर"]', 'जयपुर');
  await G.fill('.modal input[placeholder="पूरा पता"]', 'मालवीय नगर');
  await G.click('form button >> nth=-1'); await G.waitForTimeout(700);
  await G.fill('.modal input[placeholder="Enter UTR / Transaction ID"]', 'UTR' + uniq + '99');
  await G.click('text=UTR जमा करें'); await G.waitForTimeout(1500);
  const admin = (await api('/api/auth/admin-login', null, 'POST', { email: AEMAIL, password: APASS })).token;
  ok(!!admin, 'admin can log in via API');
  let sup = (await api('/api/store?keys=shriHariSupporters', admin)).data.shriHariSupporters;
  const rec = sup.find((s) => s.name.includes(uniq));
  ok(rec && rec.status === 'Awaiting' && rec.txnId === 'UTR' + uniq + '99', 'donation saved as Awaiting with UTR');
  const pub = (await api('/api/store?keys=shriHariSupporters')).data.shriHariSupporters || [];
  ok(!pub.some((s) => s.name.includes(uniq) && s.status === 'Paid'), 'unconfirmed donation is not public/paid');
  ok(!pub.some((s) => s.email), 'public supporters list hides donor e-mail');

  // 4. admin approves -> shows up on the public page
  await api('/api/store/shriHariSupporters', admin, 'PUT', { upserts: [{ ...rec, status: 'Paid' }], deletes: [] });
  const P = await mk(); await P.goto(BASE); await P.waitForTimeout(1000);
  ok(await P.isVisible('text=राम शर्मा ' + uniq), 'confirmed donor appears on the public supporters list');

  // 5. admin logs in through the UI and sees the dashboard
  const AD = await mk(); await AD.goto(BASE); await AD.waitForTimeout(600);
  await AD.click('text=Admin Login'); await AD.waitForTimeout(300);
  await AD.fill('.modal input[type=email]', AEMAIL);
  await AD.fill('.modal input[type=password]', APASS);
  await AD.click('text=Open Dashboard'); await AD.waitForTimeout(1500);
  ok(await AD.evaluate(() => location.hash === '#admin'), 'admin dashboard opens through the UI');
  const bad = await mk(); await bad.goto(BASE); await bad.waitForTimeout(500);
  await bad.click('text=Admin Login'); await bad.waitForTimeout(300);
  await bad.fill('.modal input[type=email]', AEMAIL); await bad.fill('.modal input[type=password]', 'wrong-password');
  await bad.click('text=Open Dashboard'); await bad.waitForTimeout(1000);
  ok(await bad.evaluate(() => location.hash !== '#admin'), 'wrong admin password is rejected');


  // 6. online payment (Razorpay Checkout is faked in the browser; the server still checks the real HMAC signature)
  if (process.env.E2E_FAKE_RAZORPAY) {
    const crypto = require('crypto');
    const Z = await mk();
    await Z.exposeFunction('__sign', (o, p) => crypto.createHmac('sha256', 'e2e_secret').update(o + '|' + p).digest('hex'));
    await Z.route('https://checkout.razorpay.com/**', (r) => r.fulfill({ contentType: 'application/javascript', body:
      "window.Razorpay=function(o){this.o=o;this.on=function(){}};window.Razorpay.prototype.open=async function(){var o=this.o;window.__rzpOpts=o;var s=await window.__sign(o.order_id,'pay_E2E" + uniq + "');o.handler({razorpay_order_id:o.order_id,razorpay_payment_id:'pay_E2E" + uniq + "',razorpay_signature:s})};" }));
    await Z.goto(BASE); await Z.waitForTimeout(800);
    await Z.click('text=🙏 सेवा में सहयोग दें'); await Z.waitForTimeout(400);
    await Z.fill('.modal input[placeholder="पूरा नाम"]', 'ऑनलाइन दाता ' + uniq);
    await Z.fill('.modal input[placeholder="10 digit mobile"]', '9123456780');
    await Z.fill('.modal input[placeholder="your@email.com"]', `online${uniq}@example.com`);
    await Z.fill('.modal input[placeholder="गाँव / शहर"]', 'जयपुर'); await Z.fill('.modal input[placeholder="पूरा पता"]', 'सी स्कीम');
    await Z.click('form button >> nth=-1'); await Z.waitForTimeout(900);
    await Z.click('text=Razorpay से भुगतान करें'); await Z.waitForTimeout(2500);
    const opts = await Z.evaluate(() => window.__rzpOpts);
    ok(opts && /^order_/.test(opts.order_id) && opts.amount === 50100, 'checkout opened with a server-made order for ₹501');
    const sup2 = (await api('/api/store?keys=shriHariSupporters', admin)).data.shriHariSupporters.find((s) => s.name.includes('ऑनलाइन दाता ' + uniq));
    ok(sup2 && sup2.status === 'Paid' && sup2.txnId === 'pay_E2E' + uniq && sup2.paymentMode === 'Razorpay', 'donation became Paid only after signature verification');
    if (process.env.SHOT) await Z.screenshot({ path: process.env.SHOT });
    ok(await Z.isVisible('text=रसीद डाउनलोड करें'), 'receipt screen shown to donor');
    // forged result is refused
    const forged = await api('/api/payments/verify', null, 'POST', { supporterId: sup2.id, razorpay_order_id: sup2.orderId, razorpay_payment_id: 'pay_FORGED1', razorpay_signature: 'abcd' });
    ok(forged.ok === false, 'forged payment signature refused');
  }

  // 7. Play Store / installable-app requirements
  const man = await (await fetch(BASE + '/manifest.webmanifest')).json();
  ok(man.display === 'standalone' && man.icons.length >= 3, 'web app manifest served');
  ok((await fetch(BASE + '/sw.js')).ok && (await fetch(BASE + '/privacy')).ok && (await fetch(BASE + '/delete-account')).ok, 'service worker, privacy and delete-account pages served');
  ok(Array.isArray(await (await fetch(BASE + '/.well-known/assetlinks.json')).json()), 'assetlinks.json served');
  const L = await mk(); await L.goto(BASE); await L.waitForTimeout(1500);
  ok(!(await L.isVisible('#legal-bar')), 'no extra footer links under the site footer');
  // delete the account created in step 1 through the web page
  const D = await mk(); await D.goto(BASE + '/delete-account');
  D.on('dialog', (d) => d.accept());
  await D.fill('#e', `seeta${uniq}@example.com`); await D.fill('#p', 'secret123');
  await D.click('#b'); await D.waitForTimeout(1200);
  ok(await D.isVisible('.msg.ok'), 'account deletion page deletes the account');
  posts = (await api('/api/store?keys=shriHariPosts')).data.shriHariPosts;
  ok(!posts.some((p) => p.text.includes(uniq)), "deleted user's posts are removed");
  const relog = await api('/api/auth/login', null, 'POST', { email: `seeta${uniq}@example.com`, password: 'secret123' });
  ok(relog.ok === false, 'deleted account can no longer log in');

  await b.close();
})();
