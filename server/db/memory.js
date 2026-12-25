// In-memory implementation of the data layer. Used by the automated tests and
// for a quick demo (USE_MEMORY_DB=1). Same interface as db/mongo.js.
module.exports = function createMemoryDb() {
  let uid = 1;
  const users = new Map(); // id -> user
  let admin = null;
  const items = new Map(); // key -> Map(id -> {json,pos})
  const meta = new Map(); // key -> rev
  const messages = [];
  const sent = new Set();
  const bucket = (k) => { if (!items.has(k)) items.set(k, new Map()); return items.get(k); };
  const sortedIds = (k) => [...bucket(k).entries()].sort((a, b) => a[1].pos - b[1].pos).map(([id]) => id);

  return {
    name: 'memory',
    async connect() {},
    async disconnect() {},
    users: {
      async byEmail(e) { return [...users.values()].find((u) => u.email === e) || null; },
      async byId(id) { return users.get(String(id)) || null; },
      async create({ name, email, passwordHash, createdAtLabel }) {
        const u = { id: String(uid++), name, email, passwordHash, blocked: false, createdAtLabel, mobile: '', village: '', address: '', about: '' };
        users.set(u.id, u); return { ...u };
      },
      async update(id, patch) { const u = users.get(String(id)); if (!u) return null; Object.assign(u, patch); return { ...u }; },
      async list() { return [...users.values()].map((u) => ({ ...u })).reverse(); },
      async remove(id) { return users.delete(String(id)); },
    },
    admin: {
      async get() { return admin ? { ...admin } : null; },
      async set(a) { admin = { ...a }; },
    },
    items: {
      async list(k) { const b = bucket(k); return sortedIds(k).map((id) => ({ id, data: JSON.parse(b.get(id).json) })); },
      async ids(k) { return sortedIds(k); },
      async put(k, id, data) {
        const b = bucket(k); const cur = b.get(id);
        if (cur) cur.json = JSON.stringify(data);
        else { const min = Math.min(0, ...[...b.values()].map((x) => x.pos)); b.set(id, { json: JSON.stringify(data), pos: min - 1 }); }
      },
      async remove(k, ids) { const b = bucket(k); ids.forEach((i) => b.delete(i)); },
      async setOrder(k, ids) { const b = bucket(k); ids.forEach((id, i) => { if (b.has(id)) b.get(id).pos = i; }); },
    },
    meta: {
      async rev(k) { return meta.get(k) || 0; },
      async bump(k) { const r = (meta.get(k) || 0) + 1; meta.set(k, r); return r; },
      async all() { return Object.fromEntries(meta); },
    },
    messages: {
      async add(m) { messages.unshift({ ...m, createdAt: new Date() }); },
      async list() { return messages.slice(0, 500); },
    },
    sent: { async claim(id) { if (sent.has(id)) return false; sent.add(id); return true; }, async release(id) { sent.delete(id); } },
  };
};
