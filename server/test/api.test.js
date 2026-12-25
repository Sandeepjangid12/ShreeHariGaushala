process.env.USE_MEMORY_DB = '1';
process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_EMAIL = 'admin@test.com';
process.env.ADMIN_PASSWORD = 'adminpass1';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../index');
const createDb = require('../db');

let server, base;
test.before(async () => {
  const db = createDb();
  await db.connect();
  const app = await createApp(db);
  await new Promise((r) => { server = app.listen(0, r); });
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => server.close());

async function call(method, path, body, token) {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json()) };
}
const read = async (key, token) => (await call('GET', '/api/store?keys=' + key, null, token)).data[key];
const put = (key, body, token) => call('PUT', '/api/store/' + key, body, token);
const signup = async (name, email) => (await call('POST', '/api/auth/signup', { name, email, password: 'secret123' }));
const adminToken = async () => (await call('POST', '/api/auth/admin-login', { email: 'admin@test.com', password: 'adminpass1' })).token;

test('auth: signup, login, wrong password, duplicate email', async () => {
  const s = await signup('Ram', 'ram@test.com');
  assert.ok(s.ok && s.token && s.user.role === 'user');
  assert.equal((await signup('Ram2', 'ram@test.com')).ok, false);
  assert.equal((await call('POST', '/api/auth/login', { email: 'ram@test.com', password: 'nope' })).ok, false);
  const l = await call('POST', '/api/auth/login', { email: 'RAM@test.com', password: 'secret123' });
  assert.ok(l.ok && l.user.email === 'ram@test.com');
  assert.equal((await call('POST', '/api/auth/login', { email: 'ghost@test.com', password: 'x' })).ok, false);
});

test('auth: admin login + password rules', async () => {
  assert.equal((await call('POST', '/api/auth/admin-login', { email: 'admin@test.com', password: 'bad' })).ok, false);
  const a = await call('POST', '/api/auth/admin-login', { email: 'admin@test.com', password: 'adminpass1' });
  assert.ok(a.ok && a.user.role === 'admin');
  const short = await call('POST', '/api/auth/admin-credentials', { current: 'adminpass1', email: 'admin@test.com', password: 'abc', confirm: 'abc' }, a.token);
  assert.equal(short.ok, false);
  const u = await signup('U', 'u1@test.com');
  assert.equal((await call('POST', '/api/auth/admin-credentials', { current: 'adminpass1', email: 'x@y.com', password: 'longenough', confirm: 'longenough' }, u.token)).status, 403);
});

test('auth: change password and profile name', async () => {
  const u = await signup('Sita', 'sita@test.com');
  assert.equal((await call('POST', '/api/auth/change-password', { current: 'wrong', password: 'newpass12' }, u.token)).ok, false);
  assert.ok((await call('POST', '/api/auth/change-password', { current: 'secret123', password: 'newpass12' }, u.token)).ok);
  assert.ok((await call('POST', '/api/auth/login', { email: 'sita@test.com', password: 'newpass12' })).ok);
  assert.ok((await call('POST', '/api/auth/profile', { name: 'Sita Devi' }, u.token)).ok);
  assert.equal((await call('POST', '/api/auth/login', { email: 'sita@test.com', password: 'newpass12' })).user.name, 'Sita Devi');
});

test('public data is seeded; bad token gets 401', async () => {
  const posts = await read('shriHariPosts');
  assert.equal(posts.length >= 2, true);
  assert.equal((await call('GET', '/api/store', null, 'garbage')).status, 401);
});

test('posts: guest cannot post; user posts as themselves; order is newest first', async () => {
  const u = await signup('Mohan', 'mohan@test.com');
  const guest = await put('shriHariPosts', { upserts: [{ id: 900, text: 'hi', email: 'x@y.com' }] });
  assert.equal(guest.rejected, true);
  const r = await put('shriHariPosts', { upserts: [{ id: 901, name: 'FAKE', email: 'mohan@test.com', text: 'मेरी पोस्ट', likes: 500, comments: ['x'], liked: false }], order: [901, 1, 2] }, u.token);
  assert.equal(r.ok, true);
  const posts = await read('shriHariPosts', u.token);
  assert.equal(posts[0].id, 901);
  assert.equal(posts[0].name, 'Mohan');
  assert.equal(posts[0].likes, 0);
  assert.deepEqual(posts[0].comments, []);
  // impersonation is rejected
  const imp = await put('shriHariPosts', { upserts: [{ id: 902, email: 'someone@else.com', text: 'forged' }] }, u.token);
  assert.equal(imp.rejected, true);
  assert.equal((await read('shriHariPosts')).some((p) => p.id === 902), false);
});

test('posts: likes are per user; comments are append-only; only owner/admin delete', async () => {
  const a = await signup('A', 'a@test.com'), b = await signup('B', 'b@test.com');
  const base1 = (await read('shriHariPosts')).find((p) => p.id === 1);
  await put('shriHariPosts', { upserts: [{ ...base1, liked: true, likes: base1.likes + 1 }] }, a.token);
  await put('shriHariPosts', { upserts: [{ ...base1, liked: true, likes: base1.likes + 1 }] }, b.token);
  const forA = (await read('shriHariPosts', a.token)).find((p) => p.id === 1);
  const forGuest = (await read('shriHariPosts')).find((p) => p.id === 1);
  assert.equal(forA.likes, base1.likes + 2);
  assert.equal(forA.liked, true);
  assert.equal(forGuest.liked, false);
  assert.equal('likedBy' in forA, false);
  await put('shriHariPosts', { upserts: [{ ...forA, liked: false, likes: forA.likes - 1 }] }, a.token);
  assert.equal((await read('shriHariPosts', b.token)).find((p) => p.id === 1).likes, base1.likes + 1);
  // text edit on someone else's post is ignored, a comment is kept
  const cur = (await read('shriHariPosts', a.token)).find((p) => p.id === 1);
  await put('shriHariPosts', { upserts: [{ ...cur, text: 'HACKED', comments: ['wipe-attempt'] }] }, a.token);
  let after = (await read('shriHariPosts')).find((p) => p.id === 1);
  assert.notEqual(after.text, 'HACKED');
  assert.deepEqual(after.comments, cur.comments); // cannot wipe or rewrite others' comments
  await put('shriHariPosts', { upserts: [{ ...cur, text: 'HACKED', comments: [...cur.comments, 'नया कमेंट'] }] }, a.token);
  after = (await read('shriHariPosts')).find((p) => p.id === 1);
  assert.notEqual(after.text, 'HACKED');
  assert.equal(after.comments.length, cur.comments.length + 1);
  // cannot delete others' posts
  assert.equal((await put('shriHariPosts', { deletes: ['1'] }, a.token)).rejected, true);
  assert.equal((await read('shriHariPosts')).some((p) => p.id === 1), true);
});

test('admin-only content: gallery, news, team, QR, UPI', async () => {
  const u = await signup('Eve', 'eve@test.com');
  const admin = await adminToken();
  for (const key of ['shriHariGallery', 'shriHariNews', 'shriHariTeam']) {
    assert.equal((await put(key, { upserts: [{ id: 77, title: 'x' }] }, u.token)).rejected, true);
    assert.equal((await put(key, { upserts: [{ id: 77, title: 'x' }] })).rejected, true);
    assert.equal((await put(key, { upserts: [{ id: 77, title: 'ok' }] }, admin)).rejected, false);
    assert.equal((await read(key))[0].title, 'ok');
  }
  assert.equal((await put('shriHariUPI', { value: 'evil@upi' }, u.token)).rejected, true);
  assert.equal(await read('shriHariUPI'), undefined);
  await put('shriHariUPI', { value: 'gaushala@upi' }, admin);
  assert.equal(await read('shriHariUPI'), 'gaushala@upi');
  // admin can delete and reorder
  await put('shriHariGallery', { upserts: [{ id: 78, title: 'second' }], order: [78, 77, 1, 2, 3, 4] }, admin);
  assert.deepEqual((await read('shriHariGallery')).map((g) => g.id).slice(0, 2), [78, 77]);
  await put('shriHariGallery', { deletes: ['78'] }, admin);
  assert.equal((await read('shriHariGallery')).some((g) => g.id === 78), false);
});

test('donations: guest flow, no self-approval, privacy', async () => {
  const donation = { id: 5001, name: 'Donor One', email: 'donor@test.com', mobile: '9876543210', address: 'Jaipur', village: '', amount: '501', donationType: 'सामान्य', receiptId: 'SG-2026-000001', date: '10 Oct 2026', time: '10:00', paymentMode: 'UPI', status: 'Paid' };
  const c = await put('shriHariSupporters', { upserts: [donation], order: [5001] });
  assert.equal(c.ok, true);
  const admin = await adminToken();
  let adminView = (await read('shriHariSupporters', admin)).find((s) => s.id === 5001);
  assert.equal(adminView.status, 'Pending'); // forced - a guest cannot create a paid record
  // guest tries to mark as Paid with no verification
  await put('shriHariSupporters', { upserts: [{ id: 5001, paymentMode: 'Razorpay', txnId: 'pay_FAKE123456', status: 'Paid' }] });
  assert.equal((await read('shriHariSupporters', admin)).find((s) => s.id === 5001).status, 'Pending');
  // legit UPI submission -> Awaiting
  await put('shriHariSupporters', { upserts: [{ id: 5001, paymentMode: 'UPI QR', txnId: 'UTR123456789', status: 'Awaiting' }] });
  adminView = (await read('shriHariSupporters', admin)).find((s) => s.id === 5001);
  assert.equal(adminView.status, 'Awaiting');
  assert.equal(adminView.txnId, 'UTR123456789');
  // public view hides contact details and payment info
  const pub = (await read('shriHariSupporters')).find((s) => s.id === 5001);
  assert.equal(pub.mobile, 'XXXXXX3210');
  assert.equal(pub.email, undefined);
  assert.equal(pub.txnId, undefined);
  assert.equal(pub.amount, '501');
  // other logged-in user sees masked; owner (by e-mail) sees all
  const other = await signup('Other', 'other@test.com');
  assert.equal((await read('shriHariSupporters', other.token)).find((s) => s.id === 5001).email, undefined);
  const owner = await signup('Donor', 'donor@test.com');
  assert.equal((await read('shriHariSupporters', owner.token)).find((s) => s.id === 5001).mobile, '9876543210');
  // non-admin cannot reject/approve or delete
  await put('shriHariSupporters', { upserts: [{ id: 5001, status: 'Paid' }], deletes: ['5001'] }, other.token);
  assert.equal((await read('shriHariSupporters', admin)).find((s) => s.id === 5001).status, 'Awaiting');
  // admin approves; settled donations can't be changed by donors anymore
  const full = (await read('shriHariSupporters', admin)).find((s) => s.id === 5001);
  await put('shriHariSupporters', { upserts: [{ ...full, status: 'Paid' }] }, admin);
  await put('shriHariSupporters', { upserts: [{ id: 5001, status: 'Failed', txnId: 'CHANGED12345' }] });
  const done = (await read('shriHariSupporters', admin)).find((s) => s.id === 5001);
  assert.equal(done.status, 'Paid');
  assert.equal(done.txnId, 'UTR123456789');
  // invalid donations are refused
  assert.equal((await put('shriHariSupporters', { upserts: [{ id: 5002, name: 'X', amount: '-5' }] })).rejected, true);
});

test('razorpay verification checks amount and status with Razorpay', async () => {
  const config = require('../config');
  const { verifyRazorpayPayment } = require('../payments');
  assert.equal(await verifyRazorpayPayment('pay_ABC123', 100), false); // not configured
  config.razorpay.keyId = 'rzp_test_x'; config.razorpay.keySecret = 'secret';
  const mk = (p) => async (url) => ({ ok: true, json: async () => p });
  assert.equal(await verifyRazorpayPayment('pay_ABC123', 100, mk({ amount: 10000, currency: 'INR', status: 'captured' })), true);
  assert.equal(await verifyRazorpayPayment('pay_ABC123', 100, mk({ amount: 5000, currency: 'INR', status: 'captured' })), false);
  assert.equal(await verifyRazorpayPayment('pay_ABC123', 100, mk({ amount: 10000, currency: 'INR', status: 'failed' })), false);
  assert.equal(await verifyRazorpayPayment('bad id', 100, mk({})), false);
  config.razorpay.keyId = ''; config.razorpay.keySecret = '';
});

test('notifications are private to each user', async () => {
  const a = await signup('N1', 'n1@test.com'), b = await signup('N2', 'n2@test.com');
  await put('shriHariNotifs', { upserts: [{ id: 'n-a', email: 'n1@test.com', title: 'for A' }, { id: 'n-b', email: 'n2@test.com', title: 'forged for B' }] }, a.token);
  await put('shriHariNotifs', { upserts: [{ id: 'n-b2', email: 'n2@test.com', title: 'for B' }] }, b.token);
  assert.deepEqual((await read('shriHariNotifs', a.token)).map((n) => n.id), ['n-a']);
  assert.deepEqual((await read('shriHariNotifs', b.token)).map((n) => n.id), ['n-b2']);
  assert.deepEqual(await read('shriHariNotifs'), []);
});

test('logs: anyone can append, only admin can read', async () => {
  const r = await put('shriHariLogs', { upserts: [{ id: 1.5, time: 't', role: 'guest', email: '-', action: 'Visit', extra: '' }] });
  assert.equal(r.ok, true);
  assert.equal(await read('shriHariLogs'), undefined);
  const u = await signup('L', 'l@test.com');
  assert.equal(await read('shriHariLogs', u.token), undefined);
  const admin = await adminToken();
  assert.equal((await read('shriHariLogs', admin)).length >= 1, true);
  assert.equal((await put('shriHariLogs', { deletes: ['1.5'] }, u.token)).rejected, true);
});

test('users list: admin only, no password data, block locks the account out', async () => {
  const u = await signup('Blockme', 'blockme@test.com');
  const admin = await adminToken();
  assert.equal(await read('shriHariUsers'), undefined);
  assert.equal(await read('shriHariUsers', u.token), undefined);
  const list = await read('shriHariUsers', admin);
  const me = list.find((x) => x.email === 'blockme@test.com');
  assert.ok(me && !('passwordHash' in me) && !('password' in me));
  assert.equal((await put('shriHariUsers', { upserts: [{ ...me, blocked: true }] }, u.token)).rejected, true);
  await put('shriHariUsers', { upserts: [{ ...me, blocked: true }] }, admin);
  assert.equal((await call('GET', '/api/store', null, u.token)).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { email: 'blockme@test.com', password: 'wrongpass' })).ok, false);
  await put('shriHariUsers', { deletes: [me.id] }, admin);
  assert.equal((await read('shriHariUsers', admin)).some((x) => x.email === 'blockme@test.com'), false);
});

test('avatars: only the owner can set their own', async () => {
  const u = await signup('Av', 'av@test.com'), v = await signup('Av2', 'av2@test.com');
  const img = 'data:image/jpeg;base64,AAAA';
  assert.equal((await put('shriHariAv_' + u.user.id, { value: img }, v.token)).rejected, true);
  assert.equal((await put('shriHariAv_' + u.user.id, { value: 'javascript:alert(1)' }, u.token)).rejected, true);
  assert.equal((await put('shriHariAv_' + u.user.id, { value: img }, u.token)).rejected, false);
  assert.equal(await read('shriHariAv_' + u.user.id), img);
  assert.equal((await call('GET', '/api/store', null, u.token)).data['shriHariAv_' + u.user.id], img);
});

test('revision numbers change when data changes (used for polling)', async () => {
  const admin = await adminToken();
  const before = (await call('GET', '/api/store/revs')).revs.shriHariNews || 0;
  await put('shriHariNews', { upserts: [{ id: 'n1', title: 'news' }] }, admin);
  const after = (await call('GET', '/api/store/revs')).revs.shriHariNews;
  assert.ok(after > before);
  await put('shriHariNews', { upserts: [{ id: 'n1', title: 'news' }] }, admin); // no-op
  assert.equal((await call('GET', '/api/store/revs')).revs.shriHariNews, after);
});

test('contact form saves messages; admin can read them; receipts need real records', async () => {
  assert.equal((await call('POST', '/api/contact', { name: '', message: '' })).status, 400);
  assert.ok((await call('POST', '/api/contact', { name: 'Visitor', mobile: '9999999999', email: 'v@test.com', message: 'Namaste' })).ok);
  const admin = await adminToken();
  assert.equal((await call('GET', '/api/admin/messages', null, admin)).messages[0].name, 'Visitor');
  assert.equal((await call('GET', '/api/admin/messages')).status, 403);
  assert.equal((await call('POST', '/api/mail/receipt', { receipt: { receiptId: 'none', email: 'a@b.com' }, kind: 'final' })).ok, false);
});

test('computeOrder keeps relative placement', () => {
  const { computeOrder } = require('../store');
  assert.deepEqual(computeOrder(['n', 'a', 'b'], ['n', 'a', 'b'], false, ['n']), ['n', 'a', 'b']);
  assert.deepEqual(computeOrder(['n', 'a', 'b'], ['a', 'b', 'n'], false, ['n']), ['a', 'b', 'n']);
  assert.deepEqual(computeOrder(['x', 'a', 'b'], ['b', 'a'], true, []), ['x', 'b', 'a']);
});

test('payments: order -> signed verify -> Paid; forged/replayed payments refused; webhook', async () => {
  const crypto = require('crypto');
  const config = require('../config');
  config.razorpay.keyId = 'rzp_live_test'; config.razorpay.keySecret = 'sekret'; config.razorpay.webhookSecret = 'whsec';
  const realFetch = global.fetch;
  global.fetch = async (url, opt) => {
    const target = String(url);
    if (target.startsWith('https://api.razorpay.com/v1/orders')) {
      const b = JSON.parse(opt.body);
      return { ok: true, json: async () => ({ id: 'order_' + b.receipt.replace(/\W/g, ''), amount: b.amount, currency: b.currency }) };
    }
    if (target.endsWith('/payments/pay_AAA111')) {
      return { ok: true, json: async () => ({ id: 'pay_AAA111', order_id: 'order_SG202607001', amount: 25100, currency: 'INR', status: 'captured' }) };
    }
    if (target.endsWith('/payments/pay_FAIL111')) {
      return { ok: true, json: async () => ({ id: 'pay_FAIL111', order_id: 'order_SG202607004', amount: 25100, currency: 'INR', status: 'failed' }) };
    if (target.endsWith('/payments/pay_OUTSIDE1')) {
      return { ok: true, json: async () => ({ id: 'pay_OUTSIDE1', order_id: 'order_some_other_site', amount: 25100, currency: 'INR', status: 'captured' }) };
    }
    }
    return realFetch(url, opt);
  };
  try {
    const mkDon = (id) => ({ id, name: 'Pay Donor', email: 'paydonor@test.com', mobile: '9876543210', address: 'Jaipur', village: '', amount: '251', donationType: 'सामान्य', receiptId: 'SG-2026-0' + id, date: '10 Oct 2026', time: '10:00', paymentMode: 'UPI' });
    await put('shriHariSupporters', { upserts: [mkDon(7001), mkDon(7002)] });
    const admin = await adminToken();
    const sig = (o, p) => crypto.createHmac('sha256', 'sekret').update(o + '|' + p).digest('hex');

    // unknown donation / order creation
    assert.equal((await call('POST', '/api/payments/order', { supporterId: 999999 })).status, 404);
    const o1 = await call('POST', '/api/payments/order', { supporterId: 7001 });
    assert.equal(o1.ok, true); assert.equal(o1.amount, 25100); assert.equal(o1.keyId, 'rzp_live_test');
    // amount can't be chosen by the browser - it always comes from the stored record
    const o1b = await call('POST', '/api/payments/order', { supporterId: 7001, amount: 1 });
    assert.equal(o1b.amount, 25100);

    // forged signature, wrong order, missing fields
    assert.equal((await call('POST', '/api/payments/verify', { supporterId: 7001, razorpay_order_id: o1.orderId, razorpay_payment_id: 'pay_AAA111', razorpay_signature: 'deadbeef' })).status, 400);
    assert.equal((await call('POST', '/api/payments/verify', { supporterId: 7001, razorpay_order_id: 'order_other', razorpay_payment_id: 'pay_AAA111', razorpay_signature: sig('order_other', 'pay_AAA111') })).status, 400);
    assert.equal((await read('shriHariSupporters', admin)).find((s) => s.id === 7001).status, 'Pending');

    // genuine
    const ok = await call('POST', '/api/payments/verify', { supporterId: 7001, razorpay_order_id: o1.orderId, razorpay_payment_id: 'pay_AAA111', razorpay_signature: sig(o1.orderId, 'pay_AAA111') });
    assert.equal(ok.ok, true); assert.equal(ok.supporter.status, 'Paid');
    const paid = (await read('shriHariSupporters', admin)).find((s) => s.id === 7001);
    assert.equal(paid.status, 'Paid'); assert.equal(paid.txnId, 'pay_AAA111'); assert.equal(paid.paymentMode, 'Razorpay');

    // A valid Checkout signature must not mark a failed/uncaptured payment as Paid.
    await put('shriHariSupporters', { upserts: [mkDon(7004)] });
    const o4 = await call('POST', '/api/payments/order', { supporterId: 7004 });
    const failed = await call('POST', '/api/payments/verify', { supporterId: 7004, razorpay_order_id: o4.orderId, razorpay_payment_id: 'pay_FAIL111', razorpay_signature: sig(o4.orderId, 'pay_FAIL111') });
    assert.equal(failed.status, 402);
    assert.equal((await read('shriHariSupporters', admin)).find((s) => s.id === 7004).status, 'Pending');
    // Generic synced-store writes cannot promote an unrelated captured payment to Paid.
    await put('shriHariSupporters', { upserts: [{ id: 7004, paymentMode: 'Razorpay', txnId: 'pay_OUTSIDE1', status: 'Paid' }] });
    assert.equal((await read('shriHariSupporters', admin)).find((s) => s.id === 7004).status, 'Pending');

    // appears on the public list; paid donations can't get a new order; replaying same payment on another donation is refused
    assert.ok((await read('shriHariSupporters')).some((s) => s.id === 7001 && s.status === 'Paid'));
    assert.equal((await call('POST', '/api/payments/order', { supporterId: 7001 })).ok, false);
    const o2 = await call('POST', '/api/payments/order', { supporterId: 7002 });
    const replay = await call('POST', '/api/payments/verify', { supporterId: 7002, razorpay_order_id: o2.orderId, razorpay_payment_id: 'pay_AAA111', razorpay_signature: sig(o2.orderId, 'pay_AAA111') });
    assert.equal(replay.status, 409);

    // webhook: bad signature rejected; good one settles donation 7002
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_BBB222', order_id: o2.orderId, status: 'captured', amount: 25100, currency: 'INR' } } } });
    const post = (b, s) => fetch(base + '/api/payments/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': s }, body: b });
    assert.equal((await post(body, 'bad')).status, 400);
    assert.equal((await read('shriHariSupporters', admin)).find((s) => s.id === 7002).status, 'Pending');
    const good = crypto.createHmac('sha256', 'whsec').update(body).digest('hex');
    assert.equal((await post(body, good)).status, 200);
    assert.equal((await read('shriHariSupporters', admin)).find((s) => s.id === 7002).status, 'Paid');
    // wrong amount in webhook is ignored
    await put('shriHariSupporters', { upserts: [mkDon(7003)] });
    const o3 = await call('POST', '/api/payments/order', { supporterId: 7003 });
    const bad = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_CCC333', order_id: o3.orderId, status: 'captured', amount: 100, currency: 'INR' } } } });
    await post(bad, crypto.createHmac('sha256', 'whsec').update(bad).digest('hex'));
    assert.equal((await read('shriHariSupporters', admin)).find((s) => s.id === 7003).status, 'Pending');
  } finally {
    global.fetch = realFetch;
    config.razorpay.keyId = ''; config.razorpay.keySecret = ''; config.razorpay.webhookSecret = '';
  }
});

test('admin login follows .env until the admin changes it in the panel', async () => {
  const config = require('../config');
  const old = { e: config.adminEmail, p: config.adminPassword };
  const db2 = createDb(); await db2.connect();
  const login = async (srv, email, password) => (await (await fetch('http://127.0.0.1:' + srv.address().port + '/api/auth/admin-login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })).json());
  const start = async () => { const app = await createApp(db2); let s; await new Promise((r) => { s = app.listen(0, r); }); return s; };
  try {
    config.adminEmail = 'first@test.com'; config.adminPassword = 'FirstPass1';
    let s = await start(); assert.equal((await login(s, 'first@test.com', 'FirstPass1')).ok, true); s.close();
    // .env edited and server restarted -> new login works, old one stops
    config.adminEmail = 'second@test.com'; config.adminPassword = 'SecondPass1';
    s = await start(); assert.equal((await login(s, 'second@test.com', 'SecondPass1')).ok, true);
    assert.equal((await login(s, 'first@test.com', 'FirstPass1')).ok, false);
    // admin changes login inside the panel -> later .env edits no longer override it
    const t = (await login(s, 'second@test.com', 'SecondPass1')).token;
    const ch = await (await fetch('http://127.0.0.1:' + s.address().port + '/api/auth/admin-credentials', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ current: 'SecondPass1', email: 'panel@test.com', password: 'PanelPass12', confirm: 'PanelPass12' }) })).json();
    assert.equal(ch.ok, true); s.close();
    config.adminEmail = 'third@test.com'; config.adminPassword = 'ThirdPass1';
    s = await start(); assert.equal((await login(s, 'panel@test.com', 'PanelPass12')).ok, true); s.close();
  } finally { config.adminEmail = old.e; config.adminPassword = old.p; }
});
