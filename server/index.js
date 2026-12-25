const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
const config = require('./config');
const createDb = require('./db');
const mail = require('./mail');

function lim(windowMin, max, message) {
  return rateLimit({ windowMs: windowMin * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, message: { ok: false, error: message || 'Too many requests, try later' } });
}

async function createApp(db) {
  const app = express();
  if (process.env.TRUST_PROXY) {
    const value = String(process.env.TRUST_PROXY).trim();
    const parsed = /^\d+$/.test(value) ? Number(value) : ({ true: true, false: false }[value.toLowerCase()] ?? value);
    app.set('trust proxy', parsed);
  }
  app.disable('x-powered-by');
  // CSP is off because the single-page app uses inline scripts and CDN libraries (react-toastify, razorpay).
  app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
  // The current React bundle contains inline scripts; CSP is intentionally not enabled until it can be
  // introduced with nonces/hashes without changing the existing UI. Keep sensitive API responses private.
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(compression());
  app.use(express.json({ limit: '12mb', verify: (req, res, buf) => { if (String(req.originalUrl || req.url || '').startsWith('/api/payments/webhook')) req.rawBody = buf; } }));

  const limiters = {
    auth: lim(15, 40, 'बहुत ज़्यादा प्रयास — कुछ देर बाद कोशिश करें'),
    write: lim(15, 600),
    contact: lim(10, 6),
    mail: lim(10, 30),
  };
  const auth = require('./auth')(db, app, limiters);
  const store = require('./store')(db, app, { attach: auth.attach, limiters });
  require('./payRoutes')(db, app, { attach: auth.attach, limiters });
  await auth.seedAdmin();
  await store.seed();

  app.get('/api/health', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, db: db.name, environment: config.prod ? 'production' : 'development' });
  });

  // Contact form
  app.post('/api/contact', limiters.contact, async (req, res, next) => {
    try {
      const b = req.body || {};
      const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
      const msg = { name: s(b.name, 100), mobile: s(b.mobile, 20), email: s(b.email, 160), message: s(b.message, 3000), ip: req.ip };
      if (!msg.name || !msg.message) return res.status(400).json({ ok: false, error: 'नाम और संदेश आवश्यक हैं' });
      await db.messages.add(msg);
      mail.send({ to: config.adminEmail, replyTo: msg.email || undefined, subject: 'वेबसाइट संदेश — ' + msg.name,
        html: `<p><b>${mail.esc(msg.name)}</b> (${mail.esc(msg.mobile)} ${mail.esc(msg.email)})</p><p>${mail.esc(msg.message).replace(/\n/g, '<br>')}</p>` });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
  app.get('/api/admin/messages', auth.attach, auth.requireAdmin, async (req, res, next) => {
    try { res.json({ ok: true, messages: await db.messages.list() }); } catch (e) { next(e); }
  });

  // Receipt e-mails (only for real donation records, once per receipt+kind)
  app.post('/api/mail/receipt', limiters.mail, auth.attach, async (req, res, next) => {
    try {
      const { receipt, kind } = req.body || {};
      if (!receipt || !['ack', 'final'].includes(kind) || !mail.enabled()) return res.json({ ok: false });
      const rows = (await db.items.list('shriHariSupporters')).map((i) => i.data);
      const s = rows.find((d) => d.receiptId && d.receiptId === receipt.receiptId && String(d.email || '').toLowerCase() === String(receipt.email || '').toLowerCase());
      if (!s) return res.json({ ok: false });
      if (kind === 'final' && s.status !== 'Paid') return res.json({ ok: false });
      if (kind === 'ack' && !['Pending', 'Awaiting'].includes(s.status)) return res.json({ ok: false });
      const claimId = s.receiptId + ':' + kind;
      if (!(await db.sent.claim(claimId))) return res.json({ ok: true, duplicate: true });
      const ok = await mail.send({ to: s.email, subject: kind === 'ack' ? 'भुगतान अनुरोध प्राप्त — श्री हरि गौशाला' : 'आपकी सेवा रसीद — श्री हरि गौशाला', html: mail.receiptHtml(s, kind) });
      if (!ok) { await db.sent.release(claimId); return res.json({ ok: false }); }
      if (kind === 'final') { await db.items.put('shriHariSupporters', String(s.id), { ...s, emailSent: true }); await db.meta.bump('shriHariSupporters'); }
      res.json({ ok: true });
    } catch (e) { next(e); }
  });


  // Android app (Trusted Web Activity) ownership proof - required so the Play Store app opens full-screen without a URL bar.
  app.get('/.well-known/assetlinks.json', (req, res) => {
    const { package: pkg, sha256 } = config.android;
    res.json(sha256.length ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: sha256 } }] : []);
  });
  app.get('/privacy', (req, res) => res.sendFile(path.join(config.clientDir, 'privacy.html')));
  app.get('/delete-account', (req, res) => res.sendFile(path.join(config.clientDir, 'delete-account.html')));

  app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'not found' }));

  // React frontend
  app.use(express.static(config.clientDir, {
    index: false,
    maxAge: '7d',
    setHeaders: (res, file) => { if (file.endsWith('.html') || file.endsWith('sync.js') || file.endsWith('sw.js') || file.endsWith('.webmanifest')) res.setHeader('Cache-Control', 'no-cache'); },
  }));
  app.get('*', (req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(path.join(config.clientDir, 'index.html')); });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ ok: false, error: 'File बहुत बड़ी है' });
    console.error(err);
    res.status(500).json({ ok: false, error: 'Server error' });
  });
  return app;
}

async function main() {
  const db = createDb();
  await db.connect();
  console.log('[db] connected: ' + db.name);
  const app = await createApp(db);
  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(config.port, () => resolve(instance));
    instance.once('error', reject);
  }).catch(async (error) => {
    if (error.code === 'EADDRINUSE') {
      throw new Error(`Port ${config.port} is already in use. Set PORT to a free port in .env or stop the existing server.`);
    }
    throw error;
  });
  server.requestTimeout = 120000;
  server.headersTimeout = 65000;
  server.keepAliveTimeout = 5000;
  console.log('Shree Hari Gaushala running on port ' + config.port);

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] ${signal} received; shutting down gracefully`);
    server.close(async (error) => {
      try { if (typeof db.disconnect === 'function') await db.disconnect(); } catch (e) { console.error('[db] disconnect failed:', e.message); }
      if (error) { console.error('[server] shutdown failed:', error.message); process.exitCode = 1; }
    });
    setTimeout(() => { console.error('[server] graceful shutdown timed out'); process.exit(1); }, 10000).unref();
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

if (require.main === module) main().catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
module.exports = { createApp };
