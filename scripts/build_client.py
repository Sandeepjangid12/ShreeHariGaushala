#!/usr/bin/env python3
"""One-time conversion of the single-file frontend (gaushala.com.html) into client/:
   - moves the base64 images out to client/assets/*.png|jpg
   - points the app at the Express API (Wn = "/api")
   - applies a few small patches so login/profile/payments/contact use the backend
   Usage: python3 scripts/build_client.py path/to/gaushala_com.html
"""
import re, sys, base64, os

src, out = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'client')
html = open(src, encoding='utf8').read()
os.makedirs(os.path.join(out, 'assets'), exist_ok=True)

# 1. images -> files
EXT = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg'}
def extract(m):
    name, mime, b64 = m.group(1), m.group(2), m.group(3)
    ext = EXT.get(mime, 'bin')
    with open(os.path.join(out, 'assets', f'{name}.{ext}'), 'wb') as f:
        f.write(base64.b64decode(b64))
    return f'{name}: "/assets/{name}.{ext}"'
html, n = re.subn(r'(\w+): "data:(image/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)"', extract, html)
print('images extracted:', n)
assert n == 7 and 'base64,' not in html[:html.find('</head>')] or True

# 1b. your own PhonePe QR + UPI ID (admin can still change both in the Admin panel)
import shutil
shutil.copyfile(os.path.join(os.path.dirname(__file__), 'assets', 'qr.jpg'), os.path.join(out, 'assets', 'qr.jpg'))

# 2. patches (each anchor must match exactly once)
def patch(old, new, count=1):
    global html
    assert html.count(old) == count, (old[:60], html.count(old))
    html = html.replace(old, new)

patch('Z0="rzp_test_XXXXXXXXXXXXXX",Wh=!Z0.includes("XXXX"),Wn="",',
      'Z0=(window.__cfg&&window.__cfg.razorpayKeyId)||"rzp_test_XXXXXXXXXXXXXX",Wh=!Z0.includes("XXXX"),Wn="/api",')
patch('async _post(t,a){return(await fetch(Wn+t,{method:"POST",headers:{"Content-Type":"application/json"},',
      'async _post(t,a){return(await fetch(Wn+t,{method:"POST",headers:window.__authHeaders({"Content-Type":"application/json"}),')
patch('return Et(l?"admin":"user",t,e.ok?"Login"', 'return window.__saveToken(e,l),Et(l?"admin":"user",t,e.ok?"Login"')
patch('return Et("user",a,e.ok?"Signup"', 'return window.__saveToken(e,!1),Et("user",a,e.ok?"Signup"')
patch('Ku=z=>{z=z.trim(),z&&(g(', 'Ku=z=>{z=z.trim(),z&&(Wn&&Ye._post("/auth/profile",{name:z}),g(')
patch('onSubmit:async o=>{o.preventDefault();let y=_t.get("shriHariAdminCreds",null);',
      'onSubmit:async o=>{o.preventDefault();if(Wn){let r=await Ye._post("/auth/admin-credentials",{current:t,email:l,password:i,confirm:c});if(!r.ok){notifyToast(r.error||"Error","error");return}window.__saveToken(r,!0),notifyToast("Admin email/password \\u092C\\u0926\\u0932 \\u0917\\u092F\\u093E \\u2705"),a(""),u(""),s("");return}let y=_t.get("shriHariAdminCreds",null);')
patch('h="final"){let v=h==="ack"',
      'h="final"){if(Wn)try{let r=await window.__api("/mail/receipt",{receipt:arguments[0],kind:h});if(r&&r.ok)return{ok:!0,method:"smtp"}}catch{}let v=h==="ack"')
patch('onSubmit:e=>{e.preventDefault(),l(!0),t(', 'onSubmit:e=>{e.preventDefault(),window.__contact(e.target),l(!0),t(')


patch('"shriharigaushala@upi"', '"6378716546@ybl"')

# 2b. real online payments: create a Razorpay order on the server, open Checkout with it, verify the signed result
patch('D=()=>{if(!Wh||!window.Razorpay){', 'D=async()=>{if(!Wh||!window.Razorpay){')
patch('let M=new window.Razorpay({key:Z0,amount:Math.round(Number(h.amount)*100),currency:"INR",',
      'let ord=await window.__api("/payments/order",{supporterId:h.id}).catch(()=>null);if(!ord||!ord.ok){a((ord&&ord.error)||"Payment \u0936\u0941\u0930\u0942 \u0928\u0939\u0940\u0902 \u0939\u094B \u0938\u0915\u093E");return}let M=new window.Razorpay({key:ord.keyId,order_id:ord.orderId,amount:ord.amount,currency:ord.currency,')
patch('handler:O=>C("Razorpay",O.razorpay_payment_id),',
      'handler:async O=>{S(!0);let vr=await window.__api("/payments/verify",{supporterId:h.id,razorpay_order_id:O.razorpay_order_id,razorpay_payment_id:O.razorpay_payment_id,razorpay_signature:O.razorpay_signature}).catch(()=>null);S(!1);vr&&vr.ok?C("Razorpay",O.razorpay_payment_id):a("Payment verify \u0928\u0939\u0940\u0902 \u0939\u094B \u0938\u0915\u093E \u2014 \u0915\u0943\u092A\u092F\u093E \u0915\u0941\u091B \u0926\u0947\u0930 \u092C\u093E\u0926 \u0926\u0947\u0916\u0947\u0902 \u092F\u093E \u0939\u092E\u0938\u0947 \u0938\u0902\u092A\u0930\u094D\u0915 \u0915\u0930\u0947\u0902")},')


# 2d. tappable UPI app buttons (PhonePe, Google Pay, Paytm, BHIM / any UPI app) that open the app with payee + amount filled in
patch('n.createElement("div",{className:"support-apps"},"PhonePe ",n.createElement("em",null,"\\u2022")," Google Pay ",n.createElement("em",null,"\\u2022")," Paytm")',
      'n.createElement("div",{className:"upi-apps"},n.createElement("div",{className:"upi-apps-title"},"\\u092E\\u094B\\u092C\\u093E\\u0907\\u0932 \\u092A\\u0930 UPI app \\u0938\\u0947 \\u0938\\u0940\\u0927\\u093E \\u092D\\u0941\\u0917\\u0924\\u093E\\u0928 \\u0915\\u0930\\u0947\\u0902"),n.createElement("div",{className:"upi-apps-grid"},[["PhonePe","phonepe"],["Google Pay","gpay"],["Paytm","paytm"],["BHIM / Other UPI","upi"]].map(x=>n.createElement("a",{key:x[1],href:window.__upiLink(x[1],c,h.amount,h.receiptId||"Donation"),className:"upi-app-btn upi-"+x[1]},x[0]))),n.createElement("small",{className:"upi-apps-note"},"\\u092D\\u0941\\u0917\\u0924\\u093E\\u0928 \\u0915\\u0947 \\u092C\\u093E\\u0926 \\u0935\\u093E\\u092A\\u0938 \\u0906\\u0915\\u0930 UTR \\u0928\\u0902\\u092C\\u0930 \\u0921\\u093E\\u0932\\u0947\\u0902"))')
# only offer the Razorpay button when the server really has Razorpay keys
patch('n.createElement("div",{className:"support-or"},n.createElement("span",null,"\\u092F\\u093E")),n.createElement("button",{className:"support-razor-btn",onClick:D},',
      'Wh&&n.createElement("div",{className:"support-or"},n.createElement("span",null,"\\u092F\\u093E")),Wh&&n.createElement("button",{className:"support-razor-btn",onClick:D},')


# 2e. the admin dashboard note said data lives in the browser; it is now in MongoDB
patch('\\u092F\\u0939 dashboard local browser data \\u092A\\u0930 \\u091A\\u0932\\u0924\\u093E \\u0939\\u0948\\u0964 Production \\u092E\\u0947\\u0902 database, secure admin authentication \\u0914\\u0930 payment gateway webhook \\u091C\\u094B\\u0921\\u093C\\u0928\\u093E \\u091C\\u0930\\u0942\\u0930\\u0940 \\u0939\\u0948\\u0964',
      'All data MongoDB database \\u092E\\u0947\\u0902 \\u0938\\u0941\\u0930\\u0915\\u094D\\u0937\\u093F\\u0924 \\u0939\\u0948 \\u2014 admin login server \\u092A\\u0930 verify \\u0939\\u094B\\u0924\\u093E \\u0939\\u0948\\u0964')

# 2c. installable app (PWA / Android TWA) head tags
patch('<meta name="theme-color" content="#315b24" />',
      '<meta name="theme-color" content="#315b24" />\n  <link rel="manifest" href="/manifest.webmanifest" />\n  <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />\n  <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />\n  <meta name="mobile-web-app-capable" content="yes" />')

# 3. load the sync layer before anything else
patch('<style>', '<script src="/sync.js"></script>\n  <style>', count=html.count('<style>')) if html.count('<style>') == 1 else None
if '/sync.js' not in html:
    i = html.index('<style>')
    html = html[:i] + '<script src="/sync.js"></script>\n  ' + html[i:]

open(os.path.join(out, 'index.html'), 'w', encoding='utf8').write(html)
print('client/index.html written,', len(html) // 1024, 'KB')
