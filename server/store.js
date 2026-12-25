// Server side of the "shriHari*" keys the React app used to keep in localStorage.
// Each key has a policy that decides who may read it and which changes are accepted.

const USERS = 'shriHariUsers';
const AVATAR_RE = /^shriHariAv_([A-Za-z0-9_-]{1,64})$/;
const VALUE_ID = '_value';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isStr = (v, max) => typeof v === 'string' && v.length <= max;
const lc = (s) => String(s || '').trim().toLowerCase();
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
const clean = (arr, max, maxLen) => (Array.isArray(arr) ? arr.filter((x) => typeof x === 'string' && x.length <= maxLen).slice(0, max) : []);
const none = () => ({ upserts: [], deletes: [], orderOk: false });
const all = (_a, ctx) => ({ upserts: ctx.upserts, deletes: ctx.deletes, orderOk: true });
const adminOnly = (actor, ctx) => (actor.role === 'admin' ? all(actor, ctx) : none());
const publicRead = (_a, items) => items;

// ---------------- Posts ----------------
// Likes are tracked per user (likedBy) so the "liked" heart is correct for each person.
function postsRead(actor, items) {
  return items.map((p) => {
    const { likedBy, ...rest } = p;
    return { ...rest, liked: !!(actor.email && Array.isArray(likedBy) && likedBy.includes(actor.email)) };
  });
}
function applyLike(cur, incomingLiked, actor) {
  const lb = Array.isArray(cur.likedBy) ? cur.likedBy : [];
  const base = Math.max(0, num(cur.likes) - lb.length);
  const next = incomingLiked ? [...new Set([...lb, actor.email])] : lb.filter((e) => e !== actor.email);
  return { likes: base + next.length, likedBy: next };
}
function postsFilter(actor, { existing, upserts, deletes }) {
  if (actor.role === 'guest') return none();
  if (actor.role === 'admin') {
    return {
      orderOk: true, deletes,
      upserts: upserts.map((u) => {
        const cur = existing.get(String(u.id));
        return cur ? { ...u, likedBy: cur.likedBy || [], liked: undefined } : { ...u, likedBy: [], liked: undefined };
      }),
    };
  }
  const out = [];
  for (const u of upserts) {
    const cur = existing.get(String(u.id));
    if (!cur) {
      if (lc(u.email) !== actor.email) continue;
      out.push({ ...u, email: actor.email, name: actor.name, likes: 0, likedBy: [], comments: clean(u.comments, 0, 0), liked: undefined });
    } else {
      const own = cur.email && cur.email === actor.email;
      const like = applyLike(cur, !!u.liked, actor);
      const merged = own ? { ...u, email: cur.email, name: cur.name } : { ...cur };
      merged.likes = like.likes; merged.likedBy = like.likedBy; delete merged.liked;
      const prev = Array.isArray(cur.comments) ? cur.comments : [];
      merged.comments = own ? clean(u.comments, 500, 500) : [...prev, ...clean(Array.isArray(u.comments) ? u.comments.slice(prev.length) : [], 500, 500)].slice(0, 1000);
      out.push(merged);
    }
  }
  return { upserts: out, deletes: deletes.filter((id) => existing.get(id) && existing.get(id).email === actor.email), orderOk: false };
}

// ---------------- Supporters (donations) ----------------
const maskMobile = (m) => (typeof m === 'string' && m.length > 4 ? 'XXXXXX' + m.slice(-4) : m);
const PUBLIC_FIELDS = ['id', 'name', 'address', 'village', 'amount', 'date', 'time', 'status', 'donationType'];
function supportersRead(actor, items) {
  if (actor.role === 'admin') return items;
  return items.map((s) => {
    const owner = actor.role === 'user' && (s.uid === actor.id || (s.email && lc(s.email) === actor.email));
    if (owner) { const { uid, ...rest } = s; return rest; }
    const o = {};
    PUBLIC_FIELDS.forEach((f) => { if (s[f] !== undefined) o[f] = s[f]; });
    o.mobile = maskMobile(s.mobile);
    return o;
  });
}
async function supportersFilter(actor, { existing, upserts, deletes }, db) {
  if (actor.role === 'admin') {
    return { upserts: upserts.map((u) => { const cur = existing.get(String(u.id)); return cur && cur.uid ? { ...u, uid: cur.uid } : u; }), deletes, orderOk: true };
  }
  const out = [];
  for (const u of upserts) {
    const id = String(u.id);
    const cur = existing.get(id);
    if (!cur) {
      const amount = Number(u.amount);
      if (!isStr(u.name, 120) || !u.name.trim() || !(amount > 0) || amount > 10000000) continue;
      if (u.email && (!isStr(u.email, 160) || !EMAIL_RE.test(u.email))) continue;
      const rec = { id: u.id, name: u.name.trim(), email: u.email || '', mobile: isStr(u.mobile, 20) ? u.mobile : '', address: isStr(u.address, 400) ? u.address : '',
        village: isStr(u.village, 120) ? u.village : '', amount: String(amount), donationType: isStr(u.donationType, 120) ? u.donationType : '',
        receiptId: isStr(u.receiptId, 40) ? u.receiptId : '', date: isStr(u.date, 40) ? u.date : '', time: isStr(u.time, 20) ? u.time : '',
        paymentMode: isStr(u.paymentMode, 30) ? u.paymentMode : 'UPI', status: 'Pending' };
      if (actor.role === 'user') rec.uid = actor.id;
      out.push(rec);
      continue;
    }
    if (!['Pending', 'Awaiting', 'Failed'].includes(cur.status)) continue; // settled donations only change via admin
    if (cur.uid && cur.uid !== actor.id) continue;
    const next = { ...cur };
    if (isStr(u.paymentMode, 30)) next.paymentMode = u.paymentMode;
    if (isStr(u.txnId, 60)) next.txnId = u.txnId;
    if (typeof u.emailSent === 'boolean') next.emailSent = u.emailSent;
    if (u.status === 'Failed') next.status = 'Failed';
    else if (u.status === 'Awaiting' && isStr(next.txnId, 60) && next.txnId.trim().length >= 6) next.status = 'Awaiting';
    else if (u.status === 'Paid' && next.paymentMode === 'Razorpay') {
      // Razorpay donations may only be settled by the order-bound signature endpoint or signed webhook.
      // A generic synced store write must never promote a payment ID to Paid by itself.
    }
    out.push(next);
  }
  return { upserts: out, deletes: [], orderOk: false };
}

// ---------------- Notifications ----------------
function notifsFilter(actor, { existing, upserts, deletes }) {
  if (actor.role === 'guest') return none();
  if (actor.role === 'admin') return { upserts: upserts.filter((u) => !existing.has(String(u.id))), deletes: deletes.filter((id) => existing.get(id) && existing.get(id).email === actor.email), orderOk: false };
  return {
    upserts: upserts.filter((u) => lc(u.email) === actor.email && (!existing.has(String(u.id)) || existing.get(String(u.id)).email === actor.email)),
    deletes: deletes.filter((id) => existing.get(id) && existing.get(id).email === actor.email),
    orderOk: false,
  };
}

// ---------------- Activity logs ----------------
const ROLES = ['admin', 'user', 'guest', 'system'];
function logsFilter(actor, { existing, upserts, deletes }) {
  if (actor.role === 'admin') return all(actor, { upserts, deletes });
  const s = (v) => String(v == null ? '' : v).slice(0, 300);
  return {
    upserts: upserts.filter((u) => !existing.has(String(u.id))).slice(0, 20)
      .map((u) => ({ id: u.id, time: s(u.time), role: ROLES.includes(u.role) ? u.role : 'guest', email: s(u.email), action: s(u.action), extra: s(u.extra) })),
    deletes: [], orderOk: false,
  };
}

const ARRAY_KEYS = {
  shriHariPosts: { read: postsRead, filter: postsFilter },
  shriHariGallery: { read: publicRead, filter: adminOnly },
  shriHariNews: { read: publicRead, filter: adminOnly },
  shriHariTeam: { read: publicRead, filter: adminOnly },
  shriHariSupporters: { read: supportersRead, filter: supportersFilter },
  shriHariNotifs: { read: (a, items) => (a.email ? items.filter((n) => lc(n.email) === a.email) : []), filter: notifsFilter },
  shriHariLogs: { read: (a, items) => (a.role === 'admin' ? items : null), filter: logsFilter, keep: 500 },
};
const SCALAR_KEYS = { shriHariQR: adminOnlyScalar, shriHariUPI: adminOnlyScalar };
function adminOnlyScalar(actor, value) { return actor.role === 'admin' && value !== undefined ? { ok: true, value } : { ok: false }; }
function avatarScalar(owner) {
  return (actor, value) => {
    if (actor.role === 'guest' || String(actor.id) !== owner) return { ok: false };
    if (value === null) return { ok: true, remove: true };
    return typeof value === 'string' && value.startsWith('data:image/') && value.length < 2_000_000 ? { ok: true, value } : { ok: false };
  };
}

function computeOrder(current, incoming, isAdmin, newIds) {
  if (!Array.isArray(incoming)) return current;
  const set = new Set(current);
  if (isAdmin) {
    const known = incoming.filter((id) => set.has(id));
    const ks = new Set(known);
    return current.filter((id) => !ks.has(id)).concat(known);
  }
  const base = current.filter((id) => !newIds.includes(id));
  const idxOf = new Map(incoming.map((id, i) => [id, i]));
  const sorted = newIds.filter((id) => idxOf.has(id)).sort((a, b) => idxOf.get(b) - idxOf.get(a));
  for (const id of sorted) {
    const i = idxOf.get(id);
    let at = base.length;
    for (let j = i + 1; j < incoming.length; j++) { const p = base.indexOf(incoming[j]); if (p >= 0) { at = p; break; } }
    base.splice(at, 0, id);
  }
  const missing = newIds.filter((id) => !base.includes(id));
  return missing.concat(base);
}

module.exports = function storeModule(db, app, { attach, limiters }) {
  const sanitizeUser = (u) => ({ id: u.id, name: u.name, email: u.email, blocked: !!u.blocked, createdAt: u.createdAtLabel, mobile: u.mobile || '', village: u.village || '' });
  const isKey = (k) => k === USERS || ARRAY_KEYS[k] || SCALAR_KEYS[k] || AVATAR_RE.test(k);

  async function readKey(actor, key) {
    if (key === USERS) return actor.role === 'admin' ? { value: (await db.users.list()).map(sanitizeUser) } : null;
    const rev = await db.meta.rev(key);
    if (!rev) return null;
    if (ARRAY_KEYS[key]) {
      const items = (await db.items.list(key)).map((i) => i.data);
      const v = ARRAY_KEYS[key].read(actor, items);
      return v == null ? null : { value: v };
    }
    const row = (await db.items.list(key)).find((i) => i.id === VALUE_ID);
    return row ? { value: row.data.v } : null;
  }

  async function writeUsers(actor, body) {
    if (actor.role !== 'admin') return { rejected: true };
    let rejected = false;
    for (const u of Array.isArray(body.upserts) ? body.upserts : []) {
      const cur = u && u.id != null ? await db.users.byId(String(u.id)) : null;
      if (!cur) { rejected = true; continue; }
      const patch = { blocked: !!u.blocked };
      if (typeof u.name === 'string' && u.name.trim()) patch.name = u.name.trim().slice(0, 80);
      await db.users.update(cur.id, patch);
    }
    for (const id of Array.isArray(body.deletes) ? body.deletes : []) {
      if (await db.users.remove(String(id))) await db.items.remove('shriHariAv_' + id, [VALUE_ID]);
    }
    await db.meta.bump(USERS);
    return { rejected };
  }

  async function writeKey(actor, key, body) {
    if (key === USERS) return writeUsers(actor, body);
    const m = AVATAR_RE.exec(key);
    const scalarFn = SCALAR_KEYS[key] || (m && avatarScalar(m[1]));
    if (scalarFn) {
      const r = scalarFn(actor, body.value);
      if (!r.ok) return { rejected: true };
      if (r.remove) await db.items.remove(key, [VALUE_ID]); else await db.items.put(key, VALUE_ID, { v: r.value });
      await db.meta.bump(key);
      return { rejected: false };
    }
    const def = ARRAY_KEYS[key];
    const upserts = (Array.isArray(body.upserts) ? body.upserts : []).filter((x) => x && typeof x === 'object' && !Array.isArray(x) && x.id != null && String(x.id).length <= 100).slice(0, 2000);
    const deletes = (Array.isArray(body.deletes) ? body.deletes : []).map(String).slice(0, 2000);
    const existing = new Map((await db.items.list(key)).map((i) => [i.id, i.data]));
    const res = await def.filter(actor, { existing, upserts, deletes }, db);
    const norm = (o) => { const { likedBy, liked, uid, ...r } = o; return JSON.stringify(r); };
    const inById = new Map(upserts.map((u) => [String(u.id), norm(u)]));
    let rejected = res.upserts.length < upserts.length || res.deletes.length < deletes.length;
    let changed = false;
    const newIds = [];
    for (const u of res.upserts) {
      const id = String(u.id);
      const clone = JSON.parse(JSON.stringify(u)); // drops undefined fields
      if (inById.get(id) !== norm(clone)) rejected = true;
      if (!existing.has(id)) { newIds.push(id); changed = true; } else if (!same(existing.get(id), clone)) changed = true;
      await db.items.put(key, id, clone);
    }
    const toDelete = res.deletes.filter((id) => existing.has(id));
    if (toDelete.length) { await db.items.remove(key, toDelete); changed = true; }
    if (Array.isArray(body.order) && res.orderOk !== undefined) {
      const current = await db.items.ids(key);
      const desired = computeOrder(current, body.order.map(String).slice(0, 5000), actor.role === 'admin' && res.orderOk, newIds);
      if (!same(current, desired)) { await db.items.setOrder(key, desired); changed = true; }
    }
    if (def.keep) {
      const ids = await db.items.ids(key);
      if (ids.length > def.keep) { await db.items.remove(key, ids.slice(def.keep)); changed = true; }
    }
    if (changed || !(await db.meta.rev(key))) await db.meta.bump(key);
    return { rejected };
  }

  // Seed the two sections that ship with demo content in the original page.
  async function seed() {
    const posts = [
      { id: 1, name: 'श्री हरि गौशाला', text: 'हर परिवार गौ सेवा से जुड़े — यही हमारी छोटी सी कोशिश है। 🙏🐄', image: 'asset:service', likes: 18, likedBy: [], comments: ['गो सेवा ही ईश्वर सेवा 🙏', 'बहुत सुंदर पहल!'], time: 'आज' },
      { id: 2, name: 'सेवा परिवार', text: 'आज गौशाला में भोजन सेवा और स्वच्छता अभियान में सहयोग किया।', image: 'asset:purpose', likes: 11, likedBy: [], comments: ['जय गो माता 🐄'], time: 'कल' },
    ];
    const gallery = [
      { id: 1, type: 'image', src: 'asset:poster', title: 'श्री हरि गौशाला संकल्प' },
      { id: 2, type: 'image', src: 'asset:purpose', title: 'गौशाला का उद्देश्य' },
      { id: 3, type: 'image', src: 'asset:service', title: 'सेवा और संरक्षण' },
      { id: 4, type: 'image', src: 'asset:products', title: 'गौ आधारित उत्पाद' },
    ];
    for (const [key, list] of [['shriHariPosts', posts], ['shriHariGallery', gallery]]) {
      if (await db.meta.rev(key)) continue;
      for (const it of [...list].reverse()) await db.items.put(key, String(it.id), it);
      await db.meta.bump(key);
    }
  }

  app.get('/api/store/revs', async (req, res, next) => {
    try { res.json({ ok: true, revs: await db.meta.all() }); } catch (e) { next(e); }
  });

  app.get('/api/store', attach, async (req, res, next) => {
    try {
      const actor = req.actor;
      let keys;
      if (typeof req.query.keys === 'string') keys = req.query.keys.split(',').filter(isKey).slice(0, 40);
      else {
        keys = [USERS, ...Object.keys(ARRAY_KEYS), ...Object.keys(SCALAR_KEYS)];
        if (actor.id) keys.push('shriHariAv_' + actor.id);
      }
      const data = {};
      for (const k of keys) { const r = await readKey(actor, k); if (r) data[k] = r.value; }
      const { razorpay } = require('./config');
      res.json({ ok: true, role: actor.role, revs: await db.meta.all(), data, config: { razorpayKeyId: razorpay.keyId && razorpay.keySecret ? razorpay.keyId : '' } });
    } catch (e) { next(e); }
  });

  app.put('/api/store/:key', limiters.write, attach, async (req, res, next) => {
    try {
      const key = req.params.key;
      if (!isKey(key)) return res.status(404).json({ ok: false, error: 'unknown key' });
      const { rejected } = await writeKey(req.actor, key, req.body || {});
      const out = { ok: true, rejected: !!rejected, rev: (await db.meta.rev(key)) };
      if (rejected) { const r = await readKey(req.actor, key); out.value = r ? r.value : null; out.hasValue = !!r; }
      res.json(out);
    } catch (e) { next(e); }
  });

  return { seed, readKey, writeKey };
};
module.exports.computeOrder = computeOrder;
