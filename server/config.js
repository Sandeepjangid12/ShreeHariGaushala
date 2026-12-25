require('dotenv').config();
const path = require('path');
const crypto = require('crypto');

const prod = process.env.NODE_ENV === 'production';
const warn = (m) => console.warn('[config] WARNING: ' + m);
const isPlaceholder = (value) => !value || /^(change[-_ ]?me|changeme|replace[-_ ]?me|replace[-_ ]|your[-_ ]|choose[-_ ]|secret$)/i.test(String(value).trim());

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (prod) throw new Error('JWT_SECRET is required in production');
  jwtSecret = crypto.randomBytes(32).toString('hex');
  warn('JWT_SECRET not set - using a random one (logins reset on every restart).');
}

let adminPassword = process.env.ADMIN_PASSWORD;
if (!adminPassword) {
  if (prod) throw new Error('ADMIN_PASSWORD is required in production');
  adminPassword = 'gaushala@2024';
  warn('ADMIN_PASSWORD not set - using the old default "gaushala@2024". Set it in .env.');
}

// Fail closed for unsafe production configuration rather than silently launching with demo defaults.
if (prod) {
  if (String(jwtSecret).length < 32 || isPlaceholder(jwtSecret)) {
    throw new Error('JWT_SECRET must be a unique random secret of at least 32 characters in production');
  }
  if (String(adminPassword).length < 12 || isPlaceholder(adminPassword) || adminPassword === 'gaushala@2024') {
    throw new Error('ADMIN_PASSWORD must be a unique password of at least 12 characters in production');
  }
  if (!process.env.MONGODB_URI || /127\.0\.0\.1|localhost/i.test(process.env.MONGODB_URI)) {
    throw new Error('Set MONGODB_URI to your production MongoDB connection string');
  }
  const paymentConfigured = !!(process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_WEBHOOK_SECRET);
  if (paymentConfigured && !(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET)) {
    throw new Error('Configure RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET together');
  }
  if (process.env.PUBLIC_URL && !/^https:\/\//i.test(process.env.PUBLIC_URL)) {
    throw new Error('PUBLIC_URL must use HTTPS in production');
  }
}

module.exports = {
  prod,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/shri_hari_gaushala',
  useMemoryDb: process.env.USE_MEMORY_DB === '1',
  jwtSecret,
  adminEmail: (process.env.ADMIN_EMAIL || 'shriharigaushala8@gmail.com').trim().toLowerCase(),
  adminPassword,
  razorpay: { keyId: process.env.RAZORPAY_KEY_ID || '', keySecret: process.env.RAZORPAY_KEY_SECRET || '', webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '' },
  publicUrl: (process.env.PUBLIC_URL || '').replace(/\/$/, ''),
  android: { package: process.env.ANDROID_PACKAGE || 'in.shriharigaushala.app', sha256: (process.env.ANDROID_SHA256_FINGERPRINTS || '').split(',').map((x) => x.trim()).filter(Boolean) },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  },
  clientDir: path.join(__dirname, '..', 'client'),
};
