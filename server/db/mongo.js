// MongoDB (Mongoose) implementation of the data layer.
const mongoose = require('mongoose');

module.exports = function createMongoDb(uri) {
  const { Schema } = mongoose;
  const User = mongoose.model('User', new Schema({
    name: String,
    email: { type: String, unique: true, index: true },
    passwordHash: String,
    blocked: { type: Boolean, default: false },
    createdAtLabel: String,
    // profile details (edited on the Profile page)
    mobile: { type: String, default: '' },
    village: { type: String, default: '' },
    address: { type: String, default: '' },
    about: { type: String, default: '' },
  }, { timestamps: true }));
  const Admin = mongoose.model('Admin', new Schema({ email: String, passwordHash: String, custom: { type: Boolean, default: false } }, { timestamps: true }));
  // Every synced array item is its own document (JSON string) so big photos/videos never hit the 16MB doc limit.
  const itemSchema = new Schema({ key: String, itemId: String, json: String, pos: { type: Number, default: 0 } }, { timestamps: true });
  itemSchema.index({ key: 1, itemId: 1 }, { unique: true });
  itemSchema.index({ key: 1, pos: 1 });
  const Item = mongoose.model('Item', itemSchema);
  const Meta = mongoose.model('Meta', new Schema({ key: { type: String, unique: true }, rev: { type: Number, default: 0 } }));
  const Message = mongoose.model('Message', new Schema({ name: String, mobile: String, email: String, message: String, ip: String }, { timestamps: true }));
  const Sent = mongoose.model('Sent', new Schema({ id: { type: String, unique: true } }, { timestamps: true }));

  const shape = (u) => u && ({ id: String(u._id), name: u.name, email: u.email, passwordHash: u.passwordHash, blocked: !!u.blocked, createdAtLabel: u.createdAtLabel,
    mobile: u.mobile || '', village: u.village || '', address: u.address || '', about: u.about || '' });
  const validId = (id) => mongoose.isValidObjectId(id);

  return {
    name: 'mongodb',
    async connect() {
      mongoose.set('strictQuery', true);
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
      await Promise.all([User.init(), Admin.init(), Item.init(), Meta.init(), Message.init(), Sent.init()]);
    },
    async disconnect() { await mongoose.disconnect(); },
    users: {
      async byEmail(e) { return shape(await User.findOne({ email: e })); },
      async byId(id) { return validId(id) ? shape(await User.findById(id)) : null; },
      async create(d) { return shape(await User.create(d)); },
      async update(id, patch) { return validId(id) ? shape(await User.findByIdAndUpdate(id, { $set: patch }, { new: true })) : null; },
      async list() { return (await User.find().sort({ createdAt: -1 })).map(shape); },
      async remove(id) { if (!validId(id)) return false; return !!(await User.findByIdAndDelete(id)); },
    },
    admin: {
      async get() { const a = await Admin.findOne(); return a && { email: a.email, passwordHash: a.passwordHash, custom: !!a.custom }; },
      async set(a) { await Admin.findOneAndUpdate({}, { $set: a }, { upsert: true }); },
    },
    items: {
      async list(k) { return (await Item.find({ key: k }).sort({ pos: 1, createdAt: -1 }).lean()).map((d) => ({ id: d.itemId, data: JSON.parse(d.json) })); },
      async ids(k) { return (await Item.find({ key: k }, { itemId: 1 }).sort({ pos: 1, createdAt: -1 }).lean()).map((d) => d.itemId); },
      async put(k, id, data) {
        const json = JSON.stringify(data);
        const upd = await Item.updateOne({ key: k, itemId: id }, { $set: { json } });
        if (upd.matchedCount) return;
        const first = await Item.findOne({ key: k }, { pos: 1 }).sort({ pos: 1 }).lean();
        const pos = Math.min(0, first ? first.pos : 0) - 1;
        try { await Item.create({ key: k, itemId: id, json, pos }); }
        catch (e) { if (e.code === 11000) await Item.updateOne({ key: k, itemId: id }, { $set: { json } }); else throw e; }
      },
      async remove(k, ids) { if (ids.length) await Item.deleteMany({ key: k, itemId: { $in: ids } }); },
      async setOrder(k, ids) {
        if (!ids.length) return;
        await Item.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { key: k, itemId: id }, update: { $set: { pos: i } } } })));
      },
    },
    meta: {
      async rev(k) { const m = await Meta.findOne({ key: k }).lean(); return m ? m.rev : 0; },
      async bump(k) { return (await Meta.findOneAndUpdate({ key: k }, { $inc: { rev: 1 } }, { upsert: true, new: true })).rev; },
      async all() { const o = {}; (await Meta.find().lean()).forEach((m) => { o[m.key] = m.rev; }); return o; },
    },
    messages: {
      async add(m) { await Message.create(m); },
      async list() { return Message.find().sort({ createdAt: -1 }).limit(500).lean(); },
    },
    sent: {
      async claim(id) { try { await Sent.create({ id }); return true; } catch (e) { if (e.code === 11000) return false; throw e; } },
      async release(id) { await Sent.deleteOne({ id }); },
    },
  };
};
