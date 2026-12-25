const config = require('./config');

let transporter = null;
const enabled = () => !!(config.smtp.host && config.smtp.user);
function getTransport() {
  if (!enabled()) return null;
  if (!transporter) {
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host: config.smtp.host, port: config.smtp.port, secure: config.smtp.port === 465,
      auth: { user: config.smtp.user, pass: config.smtp.pass },
    });
  }
  return transporter;
}
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function send({ to, subject, html, replyTo }) {
  const t = getTransport();
  if (!t) return false;
  try { await t.sendMail({ from: config.smtp.from, to, subject, html, replyTo }); return true; }
  catch (e) { console.error('[mail] send failed:', e.message); return false; }
}

function receiptHtml(s, kind) {
  const ack = kind === 'ack';
  const rows = [['रसीद क्रमांक / Receipt', s.receiptId], ['तारीख / Date', s.date + ' ' + (s.time || '')], ['राशि / Amount', '₹' + s.amount],
    ['दान का प्रकार / Type', s.donationType], ['भुगतान माध्यम / Mode', s.paymentMode], ['गाँव/शहर', s.village || '-'], ['पता', s.address || '-']];
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e6dcc6;border-radius:12px;padding:22px">
<h2 style="color:#176b4d;margin-top:0">श्री हरि गौशाला</h2>
<p>नमस्ते ${esc(s.name)} जी,</p>
<p>${ack ? 'आपका भुगतान अनुरोध प्राप्त हो गया है। Admin की पुष्टि के बाद अंतिम रसीद इसी ईमेल पर भेजी जाएगी।' : 'आपका भुगतान confirm हो गया है। आपके सहयोग के लिए हार्दिक धन्यवाद 🙏'}</p>
<table style="width:100%;border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:6px;border-bottom:1px solid #eee;color:#666">${esc(k)}</td><td style="padding:6px;border-bottom:1px solid #eee"><b>${esc(v)}</b></td></tr>`).join('')}</table>
<p style="margin-top:18px">गो सेवा ही ईश्वर सेवा।<br>— श्री हरि गौशाला</p></div>`;
}

module.exports = { enabled, send, receiptHtml, esc };
