/* ---------- Profile page v2: left card (photo + details), right card (tabs + sections) ---------- */
var PF_IC={
  phone:"M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z",
  pin:"M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  cal:"M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  note:"M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7",
  heart:"M12 20s-7.5-4.6-7.5-10A4.4 4.4 0 0112 7.3 4.4 4.4 0 0119.5 10c0 5.4-7.5 10-7.5 10z",
  home:"M4 11l8-7 8 7M6 10v10h4v-6h4v6h4V10",
  chat:"M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  image:"M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9.5h.01",
  lock:"M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3M12 15v2",
  eye:"M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 14.8a2.8 2.8 0 100-5.6 2.8 2.8 0 000 5.6z",
  eyeoff:"M3 3l18 18M10.6 5.7A9.7 9.7 0 0112 5.5c6.4 0 10 6.5 10 6.5a17 17 0 01-3.2 3.9M6.6 7.1A16.6 16.6 0 002 12s3.6 6.5 10 6.5c1.6 0 3-.4 4.3-1M9.9 9.9a2.8 2.8 0 003.9 3.9",
  check:"M5 12.5l4.5 4.5L19 7.5",
  shield:"M12 3l8 3v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6z",
  edit:"M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z",
  user:"M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20v-1a5 5 0 015-5h5a5 5 0 015 5v1",
  bill:"M6 3h12v18l-3-2-3 2-3-2-3 2zM9.5 8h5M9.5 12h5"
};
function PfI({k,s=20}){return n.createElement("svg",{viewBox:"0 0 24 24",width:s,height:s,fill:"none",stroke:"currentColor",strokeWidth:1.9,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true",focusable:"false"},n.createElement("path",{d:PF_IC[k]}))}
function PfPass({onChangePw:t}){
  var ce=n.createElement,en=useTmLang()==="en",T=(x,z)=>en?z:x,
  [f,sf]=_({cur:"",nw:"",again:""}),[sh,ss]=_({cur:!1,nw:!1,again:!1}),[err,se]=_(""),[busy,sb]=_(!1),
  set=k=>e=>{var v=e.target.value;sf(o=>({...o,[k]:v}));se("")},
  rules=[[T("कम से कम 8 अक्षर","At least 8 characters"),f.nw.length>=8],[T("एक अक्षर (letter)","A letter"),/[A-Za-z\u0900-\u097F]/.test(f.nw)],[T("एक अंक (number)","A number"),/\d/.test(f.nw)]],
  score=rules.filter(r=>r[1]).length+(f.nw.length>=12?1:0)+(/[^A-Za-z0-9]/.test(f.nw)&&f.nw.length>=8?1:0),
  lvl=!f.nw?0:score<=2?1:score===3?2:3,
  lvlTxt=[ "",T("कमज़ोर","Weak"),T("ठीक-ठाक","Good"),T("मज़बूत","Strong")][lvl],
  match=f.again.length>0&&f.nw===f.again,mism=f.again.length>0&&f.nw!==f.again,
  ok=rules.every(r=>r[1])&&match&&f.cur.length>0,
  submit=async e=>{
    e.preventDefault();se("");
    if(!rules.every(r=>r[1])){se(T("नया पासवर्ड नियमों के अनुसार नहीं है।","The new password does not meet the rules."));return}
    if(!match){se(T("दोनों नए पासवर्ड एक जैसे नहीं हैं।","The two new passwords do not match."));return}
    sb(!0);var r=await t(f.cur,f.nw).catch(()=>({ok:!1,error:T("Server से संपर्क नहीं हो सका","Could not reach the server")}));sb(!1);
    if(!r.ok){se(r.error||T("पासवर्ड नहीं बदल सका","Could not change the password"));return}
    sf({cur:"",nw:"",again:""});window.notifyToast(T("पासवर्ड बदल गया ✅","Password changed ✅"),"success")
  },
  fld=(k,lb,ac,ph)=>ce("label",{key:k,className:"pw-fld"},lb,
    ce("span",{className:"pw-in"},ce("i",{className:"pw-lead"},ce(PfI,{k:"lock",s:18})),
      ce("input",{type:sh[k]?"text":"password",value:f[k],onChange:set(k),autoComplete:ac,placeholder:ph,required:!0}),
      ce("button",{type:"button",className:"pw-eye","aria-label":sh[k]?T("छिपाएँ","Hide"):T("दिखाएँ","Show"),onClick:()=>ss(o=>({...o,[k]:!o[k]}))},ce(PfI,{k:sh[k]?"eyeoff":"eye",s:19}))));
  return ce("div",{className:"pw-wrap"},
    ce("div",{className:"pw-intro"},ce("span",null,ce(PfI,{k:"shield",s:26})),ce("div",null,ce("h2",null,T("पासवर्ड बदलें","Change password")),ce("p",null,T("अपने खाते को सुरक्षित रखने के लिए मज़बूत पासवर्ड चुनें।","Choose a strong password to keep your account safe.")))),
    ce("form",{className:"pw-form",onSubmit:submit,noValidate:!0},
      fld("cur",T("वर्तमान पासवर्ड","Current password"),"current-password","••••••••"),
      fld("nw",T("नया पासवर्ड","New password"),"new-password",T("कम से कम 8 अक्षर","At least 8 characters")),
      ce("div",{className:"pw-meter","aria-live":"polite"},
        ce("div",{className:"pw-bars l"+lvl},ce("i",null),ce("i",null),ce("i",null)),
        ce("small",null,lvl?T("पासवर्ड: ","Strength: ")+lvlTxt:T("पासवर्ड की मज़बूती यहाँ दिखेगी","Strength shows here"))),
      ce("ul",{className:"pw-rules"},rules.map(([tx,pass])=>ce("li",{key:tx,className:pass?"ok":""},ce("span",null,pass&&ce(PfI,{k:"check",s:13})),tx))),
      fld("again",T("नया पासवर्ड दोबारा","Confirm new password"),"new-password",T("वही पासवर्ड फिर से लिखें","Type it again")),
      mism&&ce("p",{className:"pw-note bad"},T("पासवर्ड मेल नहीं खाते","Passwords do not match")),
      match&&ce("p",{className:"pw-note good"},ce(PfI,{k:"check",s:14}),T("पासवर्ड मेल खाते हैं","Passwords match")),
      err&&ce("p",{className:"pf-err",role:"alert"},err),
      ce("button",{className:"primary-btn pw-save",disabled:busy||!ok},busy?T("बदल रहे हैं...","Updating..."):T("पासवर्ड बदलें","Update password"))))
}
var PF_RE=/^\+?[0-9 ]{10,15}$/;
function PfSync({onMerge}){
  /* asks the server for the saved profile so every device shows what is in the database */
  kt(()=>{
    var h=window.__authHeaders?window.__authHeaders():{},dead=!1;
    if(!h.Authorization)return;
    fetch("/api/auth/me",{headers:h}).then(r=>r.json()).then(r=>{!dead&&r&&r.ok&&r.user&&onMerge(r.user)}).catch(()=>{});
    return()=>{dead=!0}
  },[]);
  return null
}
function PfForm({user:t,onSave}){
  var ce=n.createElement,en=useTmLang()==="en",T=(x,z)=>en?z:x,
  init=()=>({name:t.name||"",mobile:t.mobile||"",village:t.village||"",address:t.address||"",about:t.about||""}),
  [f,sf]=_(init),[err,se]=_(""),[busy,sb]=_(!1),
  dirty=["name","mobile","village","address","about"].some(k=>(f[k]||"")!==(t[k]||""));
  kt(()=>{sf(init())},[t.name,t.mobile,t.village,t.address,t.about]);
  var set=k=>e=>{var v=e.target.value;k==="mobile"&&(v=v.replace(/[^\d+ ]/g,"").slice(0,15));sf(o=>({...o,[k]:v}));se("")},
  submit=async e=>{
    e.preventDefault();
    var nm=f.name.trim(),mb=f.mobile.trim();
    if(!nm){se(T("नाम लिखना ज़रूरी है","Name is required"));return}
    if(mb&&!PF_RE.test(mb)){se(T("सही मोबाइल नंबर डालें (10 अंक)","Enter a valid mobile number (10 digits)"));return}
    sb(!0);var ok=await onSave({name:nm,mobile:mb,village:f.village.trim(),address:f.address.trim(),about:f.about.trim()});sb(!1);
    ok||se(T("सेव नहीं हो सका, दोबारा कोशिश करें","Could not save, please try again"))
  };
  return ce("form",{className:"pf2-form",onSubmit:submit,noValidate:!0},
    ce("label",null,T("नाम","Name")+" *",ce("input",{value:f.name,onChange:set("name"),maxLength:80,autoComplete:"name",placeholder:T("आपका पूरा नाम","Your full name")})),
    ce("label",null,T("ईमेल","Email"),ce("input",{value:t.email||"",readOnly:!0,disabled:!0})),
    ce("div",{className:"pf2-two"},
      ce("label",null,T("मोबाइल नंबर","Mobile number"),ce("input",{value:f.mobile,onChange:set("mobile"),inputMode:"tel",autoComplete:"tel",placeholder:"98XXXXXXXX"})),
      ce("label",null,T("गाँव / शहर","Village / City"),ce("input",{value:f.village,onChange:set("village"),maxLength:120,autoComplete:"address-level2",placeholder:T("जैसे: जयपुर","e.g. Jaipur")}))),
    ce("label",null,T("पता","Address"),ce("textarea",{rows:2,value:f.address,onChange:set("address"),maxLength:400,placeholder:T("पूरा पता","Full address")})),
    ce("label",null,T("अपने बारे में","About you"),ce("textarea",{rows:3,value:f.about,onChange:set("about"),maxLength:300,placeholder:T("गौ सेवा से आपका जुड़ाव...","Your connection with gau seva...")}),ce("small",{className:"pf2-count"},f.about.length+" / 300")),
    err&&ce("p",{className:"pf-err",role:"alert"},err),
    ce("button",{className:"primary-btn pf2-save",disabled:busy||!dirty},busy?T("सेव हो रहा है...","Saving..."):T("सेव करें","Save changes")))
}
function PfView({user:t,nPosts:p,nRec:r,total:tt}){
  var ce=n.createElement,en=useTmLang()==="en",T=(x,z)=>en?z:x,
  rows=[[T("पूरा नाम","Full name"),t.name],[T("ईमेल","Email"),t.email],[T("मोबाइल","Mobile"),t.mobile],[T("गाँव / शहर","Village / City"),t.village],[T("पता","Address"),t.address],[T("सदस्य बने","Member since"),t.joined]];
  return ce("div",{className:"pf2-view"},
    ce("dl",null,rows.map(([k,v])=>ce("div",{key:k},ce("dt",null,k),ce("dd",null,v||"—")))),
    ce("div",{className:"pf2-about"},ce("b",null,T("अपने बारे में","About")),ce("p",null,t.about||T("अभी कुछ नहीं लिखा गया। 'अपडेट' टैब से जोड़ें।","Nothing yet. Add it from the Update tab."))),
    ce("div",{className:"pf-stats"},
      ce("div",null,ce("b",null,p),ce("span",null,T("मेरी पोस्ट","My posts"))),
      ce("div",null,ce("b",null,r),ce("span",null,T("सहयोग","Donations"))),
      ce("div",null,ce("b",null,"₹"+tt),ce("span",null,T("कुल राशि","Total")))))
}
function PfPage({user:t,tab:a,setTab:l,posts:e,supporters:i,onLogout:c,onEditPost:s,onDeletePost:f,onSaveProfile:o,onMerge:mg,onChangePw:y,onDonate:h}){
  var ce=n.createElement,en=useTmLang()==="en",T=(x,z)=>en?z:x,
  [av,sav]=Jt("shriHariAv_"+t.id,null),fr=da(null),
  v=e.filter(A=>A.email?A.email===t.email:A.name===t.name),g=(t.email||"").toLowerCase(),
  S=i.filter(A=>(A.email||"").toLowerCase()===g&&!["Pending","Rejected","Failed"].includes(A.status)),
  Tt=S.filter(A=>A.status!=="Awaiting").reduce((A,m)=>A+(Number(m.amount)||0),0),
  tabs=[["update",T("अपडेट","Update"),"edit"],["profile",T("प्रोफ़ाइल","Profile"),"user"],["posts",T("मेरी पोस्ट","My posts"),"note"],["receipts",T("सहयोग रसीदें","Receipts"),"bill"],["password",T("पासवर्ड","Password"),"lock"]],
  cur=tabs.some(x=>x[0]===a)?a:"profile",
  pick=async F=>{if(F)try{sav(await jf(F,320)),window.notifyToast(T("फोटो अपडेट हो गई ✅","Photo updated ✅"),"success")}catch{window.notifyToast(T("फाइल पढ़ने में समस्या","Could not read the file"),"error")}},
  det=[["phone",T("मोबाइल","Mobile"),t.mobile],["pin",T("गाँव / शहर","Village / City"),t.village],["cal",T("सदस्य बने","Member since"),t.joined],["note",T("मेरी पोस्ट","My posts"),String(v.length)],["heart",T("कुल सहयोग","Total given"),"₹"+Tt]];
  return ce("section",{className:"page-wrap pf2-page"},
    ce(PfSync,{onMerge:mg}),
    ce("nav",{className:"page-crumb","aria-label":"Breadcrumb"},ce("a",{href:"#home"},"← "+T("होम","Home")),ce("span",null,"/"),ce("b",null,T("मेरी प्रोफ़ाइल","My Profile"))),
    ce("div",{className:"pf2-grid"},
      ce("aside",{className:"pf2-side"},
        ce("div",{className:"pf2-card pf2-me"},
          ce("div",{className:"pf2-ava"},
            ce(Qu,{user:t,size:132}),
            ce("button",{type:"button",className:"pf2-cam","aria-label":T("फोटो बदलें","Change photo"),title:T("फोटो बदलें","Change photo"),onClick:()=>fr.current&&fr.current.click()},
              ce("svg",{viewBox:"0 0 24 24",width:18,height:18,fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true"},ce("path",{d:"M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z"}))),
            ce("input",{ref:fr,hidden:!0,type:"file",accept:"image/*",onChange:x=>{pick(x.target.files&&x.target.files[0]);x.target.value=""}})),
          ce("h2",null,t.name),
          ce("a",{className:"pf2-mail",href:"mailto:"+t.email},t.email),
          ce("div",{className:"pf2-btns"},
            ce("button",{type:"button",className:"b1",onClick:()=>l("update")},T("प्रोफ़ाइल बदलें","Edit profile")),
            ce("button",{type:"button",className:"b2",onClick:h},T("सहयोग करें","Donate"))),
          av&&ce("button",{type:"button",className:"pf2-rm",onClick:()=>sav(null)},T("फोटो हटाएँ","Remove photo")),
          ce("ul",{className:"pf2-det"},det.map(([ic,k,val])=>ce("li",{key:k},ce("span",{"aria-hidden":"true"},ce(PfI,{k:ic,s:18})),ce("div",null,ce("small",null,k),ce("b",null,val||"—")))))),
        ce("nav",{className:"pf2-card pf2-menu","aria-label":T("त्वरित लिंक","Quick links")},
          ce("a",{href:"#home"},ce("i",null,ce(PfI,{k:"home",s:19})),T("होम","Home")),
          ce("a",{href:"#community"},ce("i",null,ce(PfI,{k:"chat",s:19})),T("समुदाय","Community")),
          ce("a",{href:"#/gallery"},ce("i",null,ce(PfI,{k:"image",s:19})),T("गैलरी","Gallery")),
          ce("button",{type:"button",className:"out",onClick:c},ce(Ge,{d:Vl.out}),"Logout"))),
      ce("section",{className:"pf2-card pf2-main"},
        ce("header",{className:"pf2-top"},ce("h1",null,T("आपकी जानकारी","Your info")),ce("p",null,T("अपनी जानकारी देखें और अपडेट करें","View and update your details"))),
        ce("div",{className:"pf2-tabs",role:"tablist"},tabs.map(([k,lb,ic])=>
          ce("button",{key:k,role:"tab",type:"button","aria-selected":cur===k,className:"pf2-tabbtn"+(cur===k?" on":""),onClick:()=>l(k)},ce(PfI,{k:ic,s:17}),ce("span",null,lb),k==="posts"&&v.length>0&&ce("i",null,v.length),k==="receipts"&&S.length>0&&ce("i",null,S.length)))),
        ce("div",{className:"pf-main pf2-body",role:"tabpanel"},
          cur==="update"&&ce(PfForm,{user:t,onSave:o}),
          cur==="profile"&&ce(PfView,{user:t,nPosts:v.length,nRec:S.length,total:Tt}),
          cur==="posts"&&ce(cp,{mine:v,onEdit:s,onDelete:f,onClose:()=>{location.hash="#community"}}),
          cur==="receipts"&&ce(sp,{rec:S,onDonate:h}),
          cur==="password"&&ce(PfPass,{onChangePw:y})))))
}

