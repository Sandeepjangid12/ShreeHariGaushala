/* Shree Hari Gaushala - data sync layer.
 * The React app keeps its data in localStorage ("shriHari*" keys). This script loads that data from the
 * Express/MongoDB backend before the app starts, and sends every later change back to the server.
 * It also polls for changes made by other visitors/admins. Loaded first in <head>. */
(function () {
  'use strict';
  var API = '/api';
  var SYNC_RE = /^(shriHari(Posts|Gallery|News|Team|QR|UPI|Supporters|Notifs|Logs|Users)|shriHariAv_[A-Za-z0-9_-]+)$/;
  var PRIVATE_KEYS = ['shriHariUsers', 'shriHariLogs', 'shriHariNotifs', 'shriHariSupporters'];
  var ALL_KEYS = ['shriHariPosts', 'shriHariGallery', 'shriHariNews', 'shriHariTeam', 'shriHariQR', 'shriHariUPI', 'shriHariSupporters', 'shriHariNotifs', 'shriHariLogs', 'shriHariUsers'];

  var ls = window.localStorage;
  var P = Storage.prototype, rawGet = P.getItem, rawSet = P.setItem, rawRemove = P.removeItem;
  function get(k) { try { return rawGet.call(ls, k); } catch (e) { return null; } }
  function set(k, v) { try { rawSet.call(ls, k, v); } catch (e) { /* storage full / blocked */ } }
  function del(k) { try { rawRemove.call(ls, k); } catch (e) { } }

  var applying = false;       // true while we write server data into localStorage (don't echo it back)
  var snap = {};              // key -> last state known to be on the server
  var revs = {};              // key -> server revision we have applied
  var pending = {};           // key -> debounce timer
  var chains = {};            // key -> promise chain (writes are sent one at a time per key)
  var lastSig = null;

  /* ---------- auth ---------- */
  function authToken() {
    if (get('shriHariAdminSession') === 'true') { var a = get('shriHariAdminToken'); if (a) return a; }
    var u = get('shriHariUser');
    if (u && u !== 'null') return get('shriHariToken');
    return null;
  }
  window.__authHeaders = function (h) { h = h || {}; var t = authToken(); if (t) h.Authorization = 'Bearer ' + t; return h; };
  window.__saveToken = function (res, isAdmin) {
    if (!res || !res.ok || !res.token) return;
    set(isAdmin ? 'shriHariAdminToken' : 'shriHariToken', res.token);
    if (isAdmin && res.user) set('shriHariAdminCreds', JSON.stringify({ email: res.user.email }));
    setTimeout(function () { refresh(true); }, 500);
  };
  function dropSession() {
    ['shriHariToken', 'shriHariAdminToken', 'shriHariUser', 'shriHariAdminSession'].forEach(del);
    location.reload();
  }

  /* ---------- http ---------- */
  function request(method, path, body) {
    return fetch(API + path, {
      method: method,
      headers: window.__authHeaders(body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (r.status === 401 && authToken() && path.indexOf('/auth/') !== 0) { dropSession(); throw new Error('session expired'); }
      return r.json();
    });
  }
  window.__api = function (path, body) { return flushAll().then(function () { return request('POST', path, body); }); };
  window.__contact = function (form) {
    try {
      var f = form.elements;
      fetch(API + '/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify((function () {
          var g = function (k, i) { return f[k] ? f[k].value : (f[i] ? f[i].value : ''); }, sub = g('subject', -1), msg = g('message', 3);
          return { name: g('name', 0), mobile: g('mobile', 1), email: g('email', 2), message: (sub ? '[' + sub + '] ' : '') + msg };
        })()) }).catch(function () { });
    } catch (e) { }
  };

  /* ---------- snapshots / diffing ---------- */
  function parse(k) { var raw = get(k); if (raw == null) return undefined; try { return JSON.parse(raw); } catch (e) { return undefined; } }
  function isItemArray(v) { return Array.isArray(v) && v.every(function (x) { return x && typeof x === 'object' && !Array.isArray(x) && x.id != null; }); }
  function snapOf(v) {
    if (isItemArray(v)) {
      var map = {}, order = [];
      v.forEach(function (x) { var id = String(x.id); map[id] = JSON.stringify(x); order.push(id); });
      return { arr: true, map: map, order: order };
    }
    return { arr: false, sc: JSON.stringify(v) };
  }
  function emptySnap() { return { arr: true, map: {}, order: [] }; }

  function applyLocal(k, value) {
    var json = JSON.stringify(value);
    if (get(k) === json) { snap[k] = snapOf(value); return; }
    applying = true; set(k, json); applying = false;
    snap[k] = snapOf(value);
    try { window.dispatchEvent(new Event('shri-local')); } catch (e) { }
  }

  function pushKey(k) {
    var v = parse(k);
    if (v === undefined) return Promise.resolve();
    var cur = snapOf(v), old = snap[k], body;
    if (cur.arr) {
      if (!old || !old.arr) old = emptySnap();
      var up = [], dl = [];
      v.forEach(function (x) { if (old.map[String(x.id)] !== cur.map[String(x.id)]) up.push(x); });
      Object.keys(old.map).forEach(function (id) { if (!(id in cur.map)) dl.push(id); });
      var orderChanged = JSON.stringify(old.order) !== JSON.stringify(cur.order);
      if (!up.length && !dl.length && !orderChanged) return Promise.resolve();
      body = { upserts: up, deletes: dl };
      if (orderChanged) body.order = cur.order;
    } else {
      if (old && !old.arr && old.sc === cur.sc) return Promise.resolve();
      body = { value: v };
    }
    var before = snap[k];
    snap[k] = cur;
    return request('PUT', '/store/' + encodeURIComponent(k), body).then(function (res) {
      if (res && res.rev) revs[k] = res.rev;
      if (res && res.rejected && !pending[k]) {
        // The server refused/changed part of it - show what the server really has.
        if (res.hasValue) applyLocal(k, res.value); else if (PRIVATE_KEYS.indexOf(k) < 0) { /* keep local */ }
      }
    }).catch(function () {
      snap[k] = before;                          // network problem: retry later
      schedule(k, 5000);
    });
  }
  function queue(k) { chains[k] = (chains[k] || Promise.resolve()).then(function () { return pushKey(k); }); return chains[k]; }
  function schedule(k, ms) {
    clearTimeout(pending[k]);
    pending[k] = setTimeout(function () { delete pending[k]; queue(k); }, ms == null ? 400 : ms);
  }
  function flushAll() {
    var ps = [];
    Object.keys(pending).forEach(function (k) { clearTimeout(pending[k]); delete pending[k]; ps.push(queue(k)); });
    Object.keys(chains).forEach(function (k) { ps.push(chains[k]); });
    return Promise.all(ps);
  }

  /* intercept the app's localStorage writes */
  P.setItem = function (k) {
    rawSet.apply(this, arguments);
    if (this === ls && !applying && SYNC_RE.test(k)) schedule(k);
  };
  window.addEventListener('pagehide', function () { Object.keys(pending).forEach(function (k) { clearTimeout(pending[k]); delete pending[k]; try { queue(k); } catch (e) { } }); });

  /* ---------- server -> browser ---------- */
  function applyPayload(payload, full) {
    window.__cfg = payload.config || window.__cfg || {};
    Object.keys(payload.data || {}).forEach(function (k) { if (!pending[k]) applyLocal(k, payload.data[k]); });
    if (full) {
      ALL_KEYS.forEach(function (k) { if (!(k in (payload.data || {})) && !pending[k]) { applying = true; del(k); applying = false; delete snap[k]; } });
    }
    if (payload.revs) Object.keys(payload.revs).forEach(function (k) { if (k in (payload.data || {}) || !(k in revs)) revs[k] = payload.revs[k]; });
  }

  // Blocking load so the app starts with server data. Falls back to the cached copy if the server is unreachable.
  try {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', API + '/store', false);
    var t0 = authToken(); if (t0) xhr.setRequestHeader('Authorization', 'Bearer ' + t0);
    xhr.send();
    if (xhr.status === 401 && t0) { ['shriHariToken', 'shriHariAdminToken', 'shriHariUser', 'shriHariAdminSession'].forEach(del); xhr.open('GET', API + '/store', false); xhr.send(); }
    if (xhr.status === 200) { applyPayload(JSON.parse(xhr.responseText), true); lastSig = authToken() || ''; }
  } catch (e) { window.__offline = true; }
  window.__cfg = window.__cfg || {};

  var refreshing = false;
  function refresh(force) {
    if (refreshing) return Promise.resolve();
    var sig = authToken() || '';
    var changedUser = lastSig !== null && sig !== lastSig;
    refreshing = true;
    var p;
    if (force || changedUser || lastSig === null) {
      p = request('GET', '/store').then(function (r) { if (r && r.ok) { applyPayload(r, true); lastSig = sig; } });
    } else {
      p = request('GET', '/store/revs').then(function (r) {
        if (!r || !r.ok) return;
        var isAdmin = get('shriHariAdminSession') === 'true';
        var stale = ALL_KEYS.filter(function (k) {
          if (!isAdmin && (k === 'shriHariLogs' || k === 'shriHariUsers')) return false;
          return r.revs[k] && r.revs[k] !== revs[k] && !pending[k];
        });
        var av = Object.keys(r.revs).filter(function (k) { return /^shriHariAv_/.test(k) && r.revs[k] !== revs[k] && get(k) !== null; });
        stale = stale.concat(av);
        if (!stale.length) return;
        return request('GET', '/store?keys=' + stale.map(encodeURIComponent).join(',')).then(function (d) {
          if (d && d.ok) { applyPayload(d, false); stale.forEach(function (k) { revs[k] = r.revs[k]; }); }
        });
      });
    }
    return p.catch(function () { }).then(function () { refreshing = false; });
  }
  setInterval(function () { if (!document.hidden) refresh(false); }, 10000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(false); });
  window.addEventListener('online', function () { refresh(true); });
  window.__syncRefresh = refresh;


  /* ---------- UPI app deep links (PhonePe, Google Pay, Paytm, BHIM...) ---------- */
  window.__upiLink = function (app, vpa, amount, note) {
    var q = 'pa=' + encodeURIComponent(vpa) + '&pn=' + encodeURIComponent('Shree Hari Gaushala') +
      '&am=' + Number(amount).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent(String(note || 'Donation').slice(0, 40));
    var base = { phonepe: 'phonepe://pay?', gpay: 'tez://upi/pay?', paytm: 'paytmmp://pay?', upi: 'upi://pay?' }[app] || 'upi://pay?';
    return base + q;
  };
  (function () {
    var st = document.createElement('style');
    st.textContent = '.upi-apps{margin-top:14px}.upi-apps-title{font-weight:700;font-size:13px;color:#234d21;margin-bottom:8px}' +
      '.upi-apps-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
      '.upi-app-btn{display:flex;align-items:center;justify-content:center;min-height:46px;padding:8px 10px;border-radius:12px;border:1.5px solid #e0d3ad;background:#fff;color:#30291f;font-weight:700;font-size:14px;text-decoration:none}' +
      '.upi-app-btn:active{transform:scale(.98)}.upi-phonepe{border-color:#5f259f;color:#5f259f}.upi-gpay{border-color:#1a73e8;color:#1a73e8}.upi-paytm{border-color:#00a3d9;color:#0078a8}.upi-upi{border-color:#176b4d;color:#176b4d}' +
      '.upi-apps-note{display:block;margin-top:8px;color:#746b5e;font-size:12px;text-align:center}';
    (document.head || document.documentElement).appendChild(st);
  })();

  /* ---------- installable app + Play Store requirements ---------- */
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () { }); });
})();
