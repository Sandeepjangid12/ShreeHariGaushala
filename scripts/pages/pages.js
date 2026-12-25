/* ==== Pages patch: gallery page, profile page, new navbar (injected before function Ph) ==== */
function useHashRoute(){
  var g=()=>{var x=location.hash;return x==="#/gallery"?"gallery":x==="#/profile"?"profile":null};
  var[r,s]=_(g),prev=da(r);
  kt(()=>{var f=()=>s(g());window.addEventListener("hashchange",f);return()=>window.removeEventListener("hashchange",f)},[]);
  kt(()=>{
    var was=prev.current;prev.current=r;
    if(r){window.scrollTo(0,0);return}
    if(was){
      var id=decodeURIComponent((location.hash||"").slice(1));
      setTimeout(()=>{var el=id&&document.getElementById(id);el?el.scrollIntoView():window.scrollTo(0,0)},30)
    }
  },[r]);
  return r
}
function useLockScroll(on){
  kt(()=>{
    if(!on)return;
    document.documentElement.classList.add("nav-lock");
    return()=>document.documentElement.classList.remove("nav-lock")
  },[on])
}

/* ---------- Gallery: preview section on the home page ---------- */
function yp({items:t}){
  var ce=n.createElement,en=useTmLang()==="en",T=(a,b)=>en?b:a,
  go=id=>{window.__galOpen=id;location.hash="#/gallery"},
  shown=t.slice(0,4),nv=t.filter(x=>x.type==="video").length,np=t.length-nv;
  return ce("section",{id:"gallery",className:"section cream"},
    ce(Qe,{kicker:"सेवा की झलक",title:"हमारी गैलरी",text:"गौ सेवा, संरक्षण और हमारे सामूहिक संकल्प की झलक — फोटो और वीडियो।"}),
    ce("div",{className:"gallery-grid"},shown.map((h,v)=>ce("div",{className:"gallery-item g"+v%4,key:h.id},
      ce("button",{onClick:()=>go(h.id),"aria-label":h.title},
        h.type==="video"?ce("video",{src:h.src,muted:!0,playsInline:!0,preload:"metadata"}):ce("img",{src:h.src,alt:h.title,loading:"lazy"}),
        ce("span",null,h.title," ",ce("b",null,h.type==="video"?"▶":"↗")))))),
    t.length===0&&ce("p",{className:"empty-note"},"अभी गैलरी में कुछ भी नहीं है।"),
    t.length>0&&ce("div",{className:"gal-more"},
      ce("a",{className:"primary-btn gal-more-btn",href:"#/gallery"},T("सभी फोटो और वीडियो देखें","View all photos & videos")," →"),
      ce("small",null,np+" "+T("फोटो","photos")+" • "+nv+" "+T("वीडियो","videos"))))
}

/* ---------- Gallery: full page ---------- */
function GalLb({list,index,onIndex,onClose}){
  var ce=n.createElement,en=useTmLang()==="en",T=(a,b)=>en?b:a,it=list[index],tx=da(null),
  prev=()=>onIndex((index-1+list.length)%list.length),next=()=>onIndex((index+1)%list.length);
  kt(()=>{
    var k=e=>{e.key==="Escape"?onClose():e.key==="ArrowLeft"?prev():e.key==="ArrowRight"&&next()};
    window.addEventListener("keydown",k);
    document.documentElement.classList.add("nav-lock");
    return()=>{window.removeEventListener("keydown",k);document.documentElement.classList.remove("nav-lock")}
  },[index,list.length]);
  if(!it)return null;
  return ce("div",{className:"gl-lb",role:"dialog","aria-modal":"true","aria-label":it.title,onClick:onClose,
    onTouchStart:e=>{tx.current=e.touches[0].clientX},
    onTouchEnd:e=>{if(tx.current==null)return;var d=e.changedTouches[0].clientX-tx.current;tx.current=null;Math.abs(d)>60&&list.length>1&&(d>0?prev():next())}},
    ce("div",{className:"gl-top",onClick:e=>e.stopPropagation()},
      ce("span",{className:"gl-count"},index+1+" / "+list.length),
      ce("button",{className:"gl-x","aria-label":T("बंद करें","Close"),onClick:onClose},"×")),
    list.length>1&&ce("button",{className:"gl-nav gl-prev","aria-label":T("पिछला","Previous"),onClick:e=>{e.stopPropagation();prev()}},"‹"),
    ce("figure",{className:"gl-fig",onClick:e=>e.stopPropagation()},
      it.type==="video"?ce("video",{key:it.id,src:it.src,controls:!0,autoPlay:!0,playsInline:!0}):ce("img",{key:it.id,src:it.src,alt:it.title}),
      ce("figcaption",null,it.title)),
    list.length>1&&ce("button",{className:"gl-nav gl-next","aria-label":T("अगला","Next"),onClick:e=>{e.stopPropagation();next()}},"›"))
}
function GalPage({items:t}){
  var ce=n.createElement,en=useTmLang()==="en",T=(a,b)=>en?b:a,
  [f,sf]=_("all"),[oi,so]=_(-1),
  nv=t.filter(x=>x.type==="video").length,np=t.length-nv,
  list=f==="all"?t:t.filter(x=>f==="video"?x.type==="video":x.type!=="video");
  kt(()=>{
    var id=window.__galOpen;
    if(id!=null){window.__galOpen=null;var i=t.findIndex(x=>String(x.id)===String(id));i>=0&&so(i)}
  },[]);
  var tabs=[["all",T("सभी","All"),t.length],["image",T("फोटो","Photos"),np],["video",T("वीडियो","Videos"),nv]];
  return ce("section",{className:"page-wrap gp-page"},
    ce("nav",{className:"page-crumb","aria-label":"Breadcrumb"},ce("a",{href:"#home"},"← "+T("होम","Home")),ce("span",null,"/"),ce("b",null,T("गैलरी","Gallery"))),
    ce(Qe,{kicker:"सेवा की झलक",title:"फोटो और वीडियो गैलरी",text:"गौशाला की सेवा, गौ माता और हमारे उत्सवों की हर झलक — सभी फोटो और वीडियो एक ही जगह।"}),
    ce("div",{className:"gp-tabs",role:"tablist"},tabs.map(([k,l,c])=>
      ce("button",{key:k,role:"tab","aria-selected":f===k,className:"gp-tab"+(f===k?" on":""),onClick:()=>sf(k)},l,ce("i",null,c)))),
    list.length?ce("div",{className:"gp-grid"},list.map((h,i)=>
      ce("button",{key:h.id,className:"gp-item"+(h.type==="video"?" is-video":""),onClick:()=>so(i),"aria-label":h.title},
        h.type==="video"?ce("video",{src:h.src,muted:!0,playsInline:!0,preload:"metadata"}):ce("img",{src:h.src,alt:h.title,loading:"lazy",decoding:"async"}),
        h.type==="video"&&ce("span",{className:"gp-play","aria-hidden":"true"},"▶"),
        ce("span",{className:"gp-cap"},ce("b",null,h.title),ce("small",null,h.type==="video"?T("वीडियो","Video"):T("फोटो","Photo")))))):
      ce("p",{className:"empty-note gp-empty"},f==="video"?T("अभी कोई वीडियो नहीं है।","No videos yet."):f==="image"?T("अभी कोई फोटो नहीं है।","No photos yet."):T("अभी गैलरी में कुछ भी नहीं है।","The gallery is empty for now.")),
    oi>=0&&ce(GalLb,{list:list,index:oi,onIndex:so,onClose:()=>so(-1)}))
}

/* ---------- Profile: full page (replaces the dropdown + popup) ---------- */
function PfGate({onLogin}){
  var ce=n.createElement,en=useTmLang()==="en",T=(a,b)=>en?b:a;
  return ce("section",{className:"page-wrap"},
    ce("div",{className:"pf-empty pf-gate"},ce("b",null,T("प्रोफ़ाइल देखने के लिए Login करें","Please log in to view your profile")),
      ce("div",{className:"pf-act",style:{justifyContent:"center",marginTop:14}},
        ce("button",{className:"solid",onClick:onLogin},"Login"),
        ce("button",{onClick:()=>{location.hash="#home"}},T("होम पर जाएँ","Go to Home")))))
}
/* ---------- Navbar: profile is a link to its own page; phones get a side drawer ---------- */
function dp({user:t,onLogin:a,onSignup:l,onLogout:e,onReceipts:i,onProfile:u,route:rt}){
  var ce=n.createElement,[c,s]=_(!1),
  f=[["होम","home"],["उद्देश्य","purpose"],["गौशाला समिति","samiti"],["समुदाय","community"],["गैलरी","gallery"],["समर्थक","supporters"],["सेवा","seva"],["संपर्क","contact"]];
  useLockScroll(c);
  kt(()=>{
    var h=()=>s(!1),r=()=>window.innerWidth>1100&&s(!1),k=e=>e.key==="Escape"&&s(!1);
    window.addEventListener("hashchange",h);window.addEventListener("resize",r);window.addEventListener("keydown",k);
    return()=>{window.removeEventListener("hashchange",h);window.removeEventListener("resize",r);window.removeEventListener("keydown",k)}
  },[]);
  return ce("header",{className:"header"},
    ce("div",{className:"top-strip"},ce("div",null,"॥ जय गो माता ॥"),ce(Vf,{className:"top"})),
    ce("div",{className:"nav-wrap"},
      ce("a",{className:"brand",href:"#home",onClick:()=>s(!1)},
        ce("span",{className:"brand-logo"},ce("img",{src:ASSETS.logo,alt:""})),
        ce("span",null,ce("b",null,"श्री हरि गौशाला"),ce("small",null,"सेवा • संरक्षण • संवर्धन"))),
      ce("button",{className:"menu","aria-label":"Menu","aria-expanded":c,"aria-controls":"site-nav",onClick:()=>s(o=>!o)},"☰"),
      ce("div",{className:"nav-backdrop"+(c?" show":""),onClick:()=>s(!1),"aria-hidden":"true"}),
      ce("nav",{id:"site-nav",className:c?"nav open":"nav","aria-label":"Main navigation"},
        ce("div",{className:"nav-drawer-head"},ce("span",{className:"brand-logo"},ce("img",{src:ASSETS.logo,alt:""})),ce("div",null,ce("b",null,"श्री हरि गौशाला"),ce("small",null,"॥ जय गो माता ॥"))),
        f.map(([o,y])=>ce("a",{key:y,href:y==="gallery"?"#/gallery":"#"+y,className:y==="gallery"&&rt==="gallery"?"active":"",onClick:()=>s(!1)},o)),
        ce(K0,null),
        t?ce("div",{className:"user-area"},
            ce(np,{user:t,onProfile:o=>{s(!1);u(o)}}),
            ce("a",{className:"um-btn user-link"+(rt==="profile"?" on":""),href:"#/profile",title:t.email||"",onClick:()=>{s(!1);u("profile")}},
              ce("span",{className:"um-av"},ce(Qu,{user:t}),ce("i",{className:"um-dot"})),
              ce("span",{className:"user-name"},t.name))):
          ce("div",{className:"auth-actions"},
            ce("button",{className:"outline-btn",onClick:()=>{s(!1);a()}},"Login"),
            ce("button",{className:"primary-btn small",onClick:()=>{s(!1);l()}},"Join Us")),
        t&&ce("button",{className:"nav-logout",onClick:()=>{s(!1);e()}},ce(Ge,{d:Vl.out}),"Logout"))))
}
