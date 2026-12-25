#!/usr/bin/env python3
"""Builds client/index.html = original compiled app (scripts/pages/original-index.html) +
     - Gallery page, Profile page v2, mobile side-drawer navbar   (pages.js, profile.js, pages.css, profile.css)
     - Committee department tabs + member card slider            (committee.js, committee.css)
   Usage: python3 scripts/apply_pages.py      (always starts from the original, so it is safe to re-run)"""
import os, re, sys
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
idx = os.path.join(root, 'client', 'index.html')
rd = lambda n: open(os.path.join(root, 'scripts/pages', n), encoding='utf8').read()
html = rd('original-index.html')
js = rd('pages.js') + '\n' + rd('profile.js')
css = rd('pages.css') + '\n' + rd('committee.css') + '\n' + rd('committee-admin.css') + '\n' + rd('profile.css') + '\n' + rd('admin.css') + '\n' + rd('spacing.css') + '\n' + rd('contact.css')
committee = rd('committee.js')
contact_js = rd('contact.js')
assert 'Pages patch' not in html

def cut(start_marker, end_marker, replacement):
    """replace everything from `function X(` up to (not including) the next top-level function"""
    global html
    assert html.count(start_marker) == 1, start_marker
    a = html.index(start_marker); b = html.index(end_marker, a)
    html = html[:a] + replacement + html[b:]

def patch(old, new):
    global html
    assert html.count(old) == 1, (old[:70], html.count(old))
    html = html.replace(old, new)

# new gallery section / navbar (old yp & dp are replaced; the new code also defines the page components)
js_yp_dp = js
cut('function yp({items:t,onOpen', 'function gp({items:t})', '')   # drop old gallery section
cut('function dp({user:t,onLogin', 'function mp({onDonate', js_yp_dp)  # drop old navbar, insert new code in its place

# committee section: department tabs + card slider
cut('function TmPublic(){', 'function TmAdmin(){', committee)
cut('function TmAdmin(){', 'function Ph(){', rd('committee-admin.js'))

# admin side buttons: title/aria-label so the icon-only phone rail is accessible
patch('n.createElement("button",{key:r,className:E===r?"active":"",onClick:()=>D(r)}','n.createElement("button",{key:r,title:va,"aria-label":va,className:E===r?"active":"",onClick:()=>D(r)}')

# Ph: route hook + render pages instead of the home sections
patch('function Ph(){let[t,a]=Jt("shriHariPosts",Ih),', 'function Ph(){let rtX=useHashRoute(),[t,a]=Jt("shriHariPosts",Ih),')
patch('n.createElement(dp,{onProfile:z=>{O(z),E("profile")},onReceipts:()=>E("receipts"),user:l,',
      'n.createElement(dp,{route:rtX,onProfile:z=>{O(z),location.hash!=="#/profile"&&(location.hash="#/profile")},onReceipts:()=>E("receipts"),user:l,')
patch('n.createElement("main",null,n.createElement(mp,{onDonate:()=>E("donate"),onLogin:()=>E("login")}),',
      'n.createElement("main",null,rtX==="gallery"?n.createElement(GalPage,{items:i.map(z=>({...z,src:kn(z.src)}))}):rtX==="profile"?(l?n.createElement(PfPage,{user:l,tab:M,setTab:O,posts:t.map(z=>({...z,image:kn(z.image)})),supporters:c,onLogout:()=>{bl(),location.hash="#home"},onEditPost:Pn,onDeletePost:xu,onSaveProfile:Spf,onMerge:z=>e(o=>o&&o.id===z.id?{...o,name:z.name||o.name,mobile:z.mobile||"",village:z.village||"",address:z.address||"",about:z.about||"",joined:z.joined||o.joined||""}:o),onChangePw:Wt,onDonate:()=>E("donate")}):n.createElement(PfGate,{onLogin:()=>E("login")})):null,...(rtX?[]:[n.createElement(mp,{onDonate:()=>E("donate"),onLogin:()=>E("login")}),')
patch('n.createElement(Np,{onNotify:L})),n.createElement(Ap,', 'n.createElement(Np,{onNotify:L})])),n.createElement(Ap,')

# save the whole profile (name, mobile, village, address, about) to the database
patch('Wt=async(z,H)=>{if(Wn)try{', 'Spf=async z=>{let r=null;try{r=await Ye._post("/auth/profile",z)}catch{}if(!r||!r.ok){L((r&&r.error||"Server \\u0938\\u0947 \\u0938\\u0902\\u092A\\u0930\\u094D\\u0915 \\u0928\\u0939\\u0940\\u0902 \\u0939\\u094B \\u0938\\u0915\\u093E")+" \\u274C","error");return!1}let q=r.user;e(o=>({...o,...q})),g(H=>H.map(U=>U.id===l.id?{...U,name:q.name}:U)),a(H=>H.map(U=>U.email&&U.email===l.email?{...U,name:q.name}:U)),L("\\u092A\\u094D\\u0930\\u094B\\u092B\\u093C\\u093E\\u0907\\u0932 \\u0938\\u0947\\u0935 \\u0939\\u094B \\u0917\\u0908 \\u2705","success");return!0},Wt=async(z,H)=>{if(Wn)try{')

# css goes last so it wins over the old rules
i = html.rindex('</style>', 0, html.index('</head>'))
html = html[:i] + '\n' + css + '\n  ' + html[i:]
# phones: allow notch / safe areas
if 'viewport-fit' not in html:
    html = re.sub(r'(<meta name="viewport" content="[^"]*)"', r'\1, viewport-fit=cover"', html, count=1)


# ---- contact page: replaces the whole old contact section ----
cut('function Np({onNotify:t})', 'function Ap({onReceipts', contact_js)
# fonts: add Playfair Display + Caveat to the existing Google Fonts import
patch("family=DM+Sans:wght@400;500;600;700&", "family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&")
# spelling: Shri -> Shree in all English text (Hindi श्री is already correct; keys like shriHari* are lowercase and untouched)
html = html.replace("Shri Hari", "Shree Hari").replace("SHRI HARI", "SHREE HARI")

open(idx, 'w', encoding='utf8').write(html)
# make browsers drop the old cached page
sw = os.path.join(root, 'client', 'sw.js'); s = open(sw, encoding='utf8').read()
open(sw, 'w', encoding='utf8').write(re.sub(r"gaushala-static-v\d+", "gaushala-static-v4", s))
print('patched', len(html)//1024, 'KB')
