const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('./config');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ADMIN_ID = 'admin';

const sign = (payload) => jwt.sign(payload, config.jwtSecret, { expiresIn: '30d' });
const userView = (u) => ({ id: u.id, name: u.name, email: u.email, role: 'user', mobile: u.mobile || '', village: u.village || '', address: u.address || '', about: u.about || '', joined: u.createdAtLabel || '' });
const adminView = (email) => ({ id: ADMIN_ID, name: 'Admin', email, role: 'admin' });

module.exports = function authModule(db, app, limiters) {
  // Seed the admin account from env on first start.
  async function seedAdmin() {
    const a = await db.admin.get();
    const hash = async () => bcrypt.hash(config.adminPassword, 10);
    if (!a) {
      await db.admin.set({ email: config.adminEmail, passwordHash: await hash(), custom: false });
      console.log('[auth] admin account created for ' + config.adminEmail);
      return;
    }
    // Until the admin changes the login inside the Admin panel, the .env values are the source of truth.
    if (!a.custom && (a.email !== config.adminEmail || !(await bcrypt.compare(config.adminPassword, a.passwordHash)))) {
      await db.admin.set({ email: config.adminEmail, passwordHash: await hash(), custom: false });
      console.log('[auth] admin login updated from .env: ' + config.adminEmail);
    } else {
      console.log('[auth] admin login email: ' + a.email);
    }
  }

  // Resolve the caller on every request: guest | user | admin. A bad/stale token -> 401 (client then logs out).
  async function attach(req, res, next) {
    req.actor = { role: 'guest' };
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) return next();
    try {
      const p = jwt.verify(h.slice(7), config.jwtSecret);
      if (p.role === 'admin') {
        const a = await db.admin.get();
        if (!a || a.email !== p.email) throw new Error('admin changed');
        req.actor = { role: 'admin', id: ADMIN_ID, email: a.email, name: 'Admin' };
      } else {
        const u = await db.users.byId(p.sub);
        if (!u) throw new Error('no user');
        if (u.blocked) return res.status(401).json({ ok: false, error: 'blocked' });
        req.actor = { role: 'user', id: u.id, email: u.email, name: u.name };
      }
      next();
    } catch (e) {
      res.status(401).json({ ok: false, error: 'session expired' });
    }
  }
  const requireUser = (req, res, next) => (req.actor.role === 'guest' ? res.status(401).json({ ok: false, error: 'login required' }) : next());
  const requireAdmin = (req, res, next) => (req.actor.role === 'admin' ? next() : res.status(403).json({ ok: false, error: 'admin only' }));

  const r = '/api/auth';
  const fail = (res, error) => res.json({ ok: false, error });
  const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  app.post(r + '/signup', limiters.auth, async (req, res, next) => {
    try {
      const email = str(req.body.email).toLowerCase();
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      if (!EMAIL_RE.test(email)) return fail(res, 'सही ईमेल डालें');
      if (password.length < 8) return fail(res, 'Password कम से कम 8 अक्षर का हो');
      if (await db.users.byEmail(email) || email === config.adminEmail) return fail(res, 'यह ईमेल पहले से registered है');
      const u = await db.users.create({
        name: str(req.body.name, 80) || email.split('@')[0],
        email,
        passwordHash: await bcrypt.hash(password, 10),
        createdAtLabel: new Date().toLocaleDateString('hi-IN'),
      });
      await db.meta.bump('shriHariUsers');
      res.json({ ok: true, user: userView(u), token: sign({ sub: u.id, role: 'user' }) });
    } catch (e) { next(e); }
  });

  app.post(r + '/login', limiters.auth, async (req, res, next) => {
    try {
      const email = str(req.body.email).toLowerCase();
      const u = await db.users.byEmail(email);
      if (!u) return fail(res, 'Invalid user — Account नहीं मिला, पहले signup करें');
      if (u.blocked) return fail(res, 'यह account admin द्वारा blocked है');
      if (!(await bcrypt.compare(String(req.body.password || ''), u.passwordHash))) return fail(res, 'गलत password');
      res.json({ ok: true, user: userView(u), token: sign({ sub: u.id, role: 'user' }) });
    } catch (e) { next(e); }
  });

  app.post(r + '/admin-login', limiters.auth, async (req, res, next) => {
    try {
      const a = await db.admin.get();
      const email = str(req.body.email).toLowerCase();
      const ok = a && email === a.email && await bcrypt.compare(String(req.body.password || ''), a.passwordHash);
      if (!ok) return fail(res, 'गलत admin email या password');
      res.json({ ok: true, user: adminView(a.email), token: sign({ role: 'admin', email: a.email }) });
    } catch (e) { next(e); }
  });

  app.post(r + '/change-password', limiters.auth, attach, requireUser, async (req, res, next) => {
    try {
      if (req.actor.role !== 'user') return fail(res, 'Admin password के लिए Admin panel का उपयोग करें');
      const u = await db.users.byId(req.actor.id);
      if (!(await bcrypt.compare(String(req.body.current || ''), u.passwordHash))) return fail(res, 'वर्तमान password गलत है');
      const np = String(req.body.password || '');
      if (np.length < 8) return fail(res, 'नया password कम से कम 8 अक्षर का हो');
      await db.users.update(u.id, { passwordHash: await bcrypt.hash(np, 10) });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  // Profile page: name + contact details. Only the fields that are sent are changed.
  const MOBILE_RE = /^\+?[0-9 ]{10,15}$/;
  app.post(r + '/profile', attach, requireUser, async (req, res, next) => {
    try {
      if (req.actor.role !== 'user') return res.json({ ok: true });
      const patch = {};
      if (req.body.name !== undefined) {
        const name = str(req.body.name, 80);
        if (!name) return fail(res, 'नाम लिखें');
        patch.name = name;
      }
      if (req.body.mobile !== undefined) {
        const mobile = str(req.body.mobile, 15);
        if (mobile && !MOBILE_RE.test(mobile)) return fail(res, 'सही मोबाइल नंबर डालें (10 अंक)');
        patch.mobile = mobile;
      }
      if (req.body.village !== undefined) patch.village = str(req.body.village, 120);
      if (req.body.address !== undefined) patch.address = str(req.body.address, 400);
      if (req.body.about !== undefined) patch.about = str(req.body.about, 300);
      if (!Object.keys(patch).length) return fail(res, 'कुछ बदला नहीं');
      const u = await db.users.update(req.actor.id, patch);
      if (!u) return fail(res, 'Account नहीं मिला');
      await db.meta.bump('shriHariUsers');
      res.json({ ok: true, user: userView(u) });
    } catch (e) { next(e); }
  });

  // Fresh copy of the signed-in user's saved profile (the page calls this so every device shows the same data).
  app.get(r + '/me', attach, requireUser, async (req, res, next) => {
    try {
      if (req.actor.role !== 'user') return res.json({ ok: true, user: adminView(req.actor.email) });
      const u = await db.users.byId(req.actor.id);
      if (!u) return fail(res, 'Account नहीं मिला');
      res.json({ ok: true, user: userView(u) });
    } catch (e) { next(e); }
  });

  app.post(r + '/admin-credentials', limiters.auth, attach, requireAdmin, async (req, res, next) => {
    try {
      const a = await db.admin.get();
      if (!(await bcrypt.compare(String(req.body.current || ''), a.passwordHash))) return fail(res, 'वर्तमान password गलत है');
      const email = str(req.body.email).toLowerCase();
      const pw = String(req.body.password || '');
      if (!EMAIL_RE.test(email)) return fail(res, 'सही ईमेल डालें');
      if (pw.length < 8 || pw !== String(req.body.confirm || '')) return fail(res, 'नया password कम से कम 8 अक्षर का हो और दोनों बार same हो');
      await db.admin.set({ email, passwordHash: await bcrypt.hash(pw, 10), custom: true });
      res.json({ ok: true, user: adminView(email), token: sign({ role: 'admin', email }) });
    } catch (e) { next(e); }
  });


  // Account deletion (Google Play requires this, in-app and on the web). Needs the account password.
  app.post(r + '/delete-account', limiters.auth, async (req, res, next) => {
    try {
      const email = str(req.body.email).toLowerCase();
      const u = await db.users.byEmail(email);
      if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.passwordHash))) return fail(res, 'ईमेल या password गलत है');
      const own = (d) => String(d.email || '').toLowerCase() === email;
      const posts = await db.items.list('shriHariPosts');
      await db.items.remove('shriHariPosts', posts.filter((p) => own(p.data)).map((p) => p.id));
      // remove this person's likes from other posts
      for (const p of posts.filter((x) => !own(x.data) && Array.isArray(x.data.likedBy) && x.data.likedBy.includes(email))) {
        await db.items.put('shriHariPosts', p.id, { ...p.data, likedBy: p.data.likedBy.filter((e) => e !== email), likes: Math.max(0, (p.data.likes || 0) - 1) });
      }
      const notifs = await db.items.list('shriHariNotifs');
      await db.items.remove('shriHariNotifs', notifs.filter((n) => own(n.data)).map((n) => n.id));
      await db.items.remove('shriHariAv_' + u.id, ['_value']);
      await db.users.remove(u.id);
      for (const k of ['shriHariPosts', 'shriHariNotifs', 'shriHariUsers', 'shriHariAv_' + u.id]) await db.meta.bump(k);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return { seedAdmin, attach, requireUser, requireAdmin };
};
