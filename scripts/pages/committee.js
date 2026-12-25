/* ==== Committee patch: department directory with phone numbers + Call / WhatsApp (replaces TmPublic) ==== */
var TMX_P={
  phone:"M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z",
  search:"M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-4.3-4.3",
  x:"M6 6l12 12M18 6L6 18",
  users:"M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20a6.5 6.5 0 0113 0M16 4.3a3.5 3.5 0 010 6.4M18 14a6 6 0 013.5 5.5",
  plus:"M12 5v14M5 12h14",edit:"M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4",trash:"M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",dots:"M12 5v.01M12 12v.01M12 19v.01",down:"M12 4v10m0 0l-4-4m4 4l4-4M5 20h14",undo:"M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3"
};
function TmI(k,s){return n.createElement("svg",{viewBox:"0 0 24 24",width:s||18,height:s||18,fill:"none",stroke:"currentColor",strokeWidth:1.9,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true",focusable:"false"},n.createElement("path",{d:TMX_P[k]}))}
/* phone number -> {show, tel, wa}; null when no usable number */
function tmNum(raw){
  var s=String(raw||"").trim(),dg=s.replace(/\D/g,"");
  if(dg.length<8)return null;
  var intl,show;
  if(s.charAt(0)==="+"){intl="+"+dg;show=dg.length===12&&dg.slice(0,2)==="91"?dg.slice(2,7)+" "+dg.slice(7):"+"+dg}
  else if(dg.length===10){intl="+91"+dg;show=dg.slice(0,5)+" "+dg.slice(5)}
  else if(dg.length===11&&dg.charAt(0)==="0"){intl="+91"+dg.slice(1);show=dg.slice(1,6)+" "+dg.slice(6)}
  else if(dg.length===12&&dg.slice(0,2)==="91"){intl="+"+dg;show=dg.slice(2,7)+" "+dg.slice(7)}
  else{intl="+"+dg;show=dg}
  return{show:show,tel:"tel:"+intl,wa:"https://wa.me/"+intl.slice(1)}
}
var TMX_DESC={fodder:["हरे चारे, सूखे चारे और संतुलित आहार की व्यवस्था।","Managing green fodder, feed preparation and daily feeding activities."],medical:["गौवंश का इलाज, टीकाकरण और स्वास्थ्य जाँच।","Treatment, vaccination and health checks for the cows."],electric:["गौशाला की बिजली, पानी पंप और रोशनी की व्यवस्था।","Electricity, water pumps and lighting of the gaushala."],clean:["गौशाला परिसर और शेड की रोज़ाना सफाई।","Daily cleaning of the premises and sheds."],care:["गौवंश की रोज़ाना देखभाल और सेवा।","Daily care and seva of the cattle."],donate:["दान, सहयोग और दानदाताओं से संपर्क।","Donations, support and donor relations."],rescue:["घायल और बीमार गौवंश का आपातकालीन रेस्क्यू।","Emergency rescue of injured and sick cattle."],coord:["सभी विभागों के बीच तालमेल और निर्णय।","Coordination and decisions across departments."],build:["शेड, निर्माण और विकास कार्य।","Sheds, construction and development work."],media:["प्रचार-प्रसार और सोशल मीडिया।","Publicity and social media."],safety:["गौशाला की सुरक्षा और निगरानी।","Security and monitoring of the gaushala."],admin:["प्रशासन, हिसाब-किताब और जवाबदेही।","Administration, accounts and accountability."]};
function tmDesc(id,en){var x=TMX_DESC[id];return x?x[en?1:0]:""}
function TmMember({m,d,en,chip}){
  var ce=n.createElement,T=(a,b)=>en?b:a,nm=tmName(m,en),r=tmRole(m,en),num=tmNum(m.mobile);
  return ce("article",{className:"tmr"+(num?"":" nonum"),style:{"--c":d[3]}},
    m.photo?ce("img",{className:"tmr-av",src:m.photo,alt:nm,loading:"lazy",decoding:"async"}):ce("span",{className:"tmr-av ini","aria-hidden":"true"},(nm||"?").charAt(0)),
    ce("div",{className:"tmr-id"},ce("h4",null,nm),ce("p",null,ce("i",null),r||T("सेवादार","Sevadaar")),chip&&ce("span",{className:"tmx-chip"},ce("i",null,TmIc(d[4],13)),en?d[2]:d[1])),
    ce("div",{className:"tmr-num"},ce("span",{className:"tmx-ph-ic"},TmI("phone",15)),num?ce("a",{href:num.tel,"aria-label":T("कॉल करें ","Call ")+nm},num.show):ce("em",null,T("नंबर उपलब्ध नहीं","Number not available"))),
    ce("div",{className:"tmr-act"},
      num?ce("a",{className:"tmx-call",href:num.tel,"aria-label":T("कॉल करें ","Call ")+nm},TmI("phone",18),ce("span",null,T("कॉल करें","Call"))):
          ce("span",{className:"tmx-call off","aria-disabled":"true"},TmI("phone",18),ce("span",null,T("कॉल करें","Call"))),
      num&&ce("a",{className:"tmx-wa",href:num.wa,target:"_blank",rel:"noreferrer","aria-label":"WhatsApp "+nm,title:"WhatsApp"},Gu.whatsapp)))
}
function TmPublic(){
  var ce=n.createElement,en=useTmLang()==="en",T=(a,b)=>en?b:a,
  [L]=Jt("shriHariTeam",TM_SEED()),[tab,setTab]=_(TM_D[0][0]),[q,setQ]=_(""),mr=da(null),first=da(!0),
  dd=id=>TM_D.find(x=>x[0]===id)||TM_D[0],
  ql=q.trim().toLowerCase(),dg=ql.replace(/\D/g,""),
  match=m=>{
    if(!ql)return!0;
    var d=dd(m.dept),hay=(m.name+" "+(m.nameEn||tmTr(m.name))+" "+(m.role||"")+" "+(m.roleEn||"")+" "+d[1]+" "+d[2]).toLowerCase();
    return hay.includes(ql)||(dg.length>=3&&String(m.mobile||"").replace(/\D/g,"").includes(dg))
  },
  cnt=id=>L.filter(m=>m.dept===id&&match(m)).length,
  total=L.filter(match).length,
  showAll=tab==="all"||!!ql,base=L.filter(m=>(showAll||m.dept===tab)&&match(m)),
  groups=TM_D.map(d=>[d,base.filter(m=>m.dept===d[0])]).filter(g=>g[1].length),
  withNum=L.filter(m=>tmNum(m.mobile)).length,
  cur=showAll?null:dd(tab),
  depBtn=(id,label,c,ic,k)=>ce("button",{key:id,type:"button",role:"tab","aria-selected":tab===id,className:"tmx-dep"+(tab===id?" on":""),style:{"--c":c},onClick:()=>setTab(id)},
    ce("span",{className:"tmx-di"},TmIc(ic,18)),ce("span",{className:"tmx-dn"},label),ce("em",null,k));
  /* on phones, bring the list into view after choosing a department */
  kt(()=>{
    if(first.current){first.current=!1;return}
    var el=mr.current;if(el&&window.innerWidth<=900){var y=el.getBoundingClientRect().top+window.scrollY-130;window.scrollTo({top:y,behavior:"smooth"})}
  },[tab]);
  return ce("section",{id:"samiti",className:"section tm-sec tmx-sec"},
    ce(Qe,{kicker:T("गो सेवा परिवार","GAU SEVA FAMILY"),title:T("श्री हरि गौशाला समिति","Shree Hari Gaushala Committee"),text:T("विभाग चुनें, सदस्य खोजें और सीधे कॉल या WhatsApp करें।","Pick a department, find a member and call or WhatsApp directly.")}),
    ce("div",{className:"tm-stats"},ce("span",null,ce("b",null,TM_D.length),T("विभाग","Departments")),ce("i",null),ce("span",null,ce("b",null,L.length),T("सेवादार","Members")),withNum>0&&ce("i",null),withNum>0&&ce("span",null,ce("b",null,withNum),T("कॉल कर सकते हैं","Reachable by phone"))),
    ce("div",{className:"tmx-dir"},
      ce("aside",{className:"tmx-side"},
        ce("label",{className:"tmx-search"},ce("span",null,TmI("search",18)),
          ce("input",{type:"search",value:q,onChange:e=>setQ(e.target.value),placeholder:T("नाम, विभाग या नंबर खोजें","Search name, department or number"),"aria-label":T("सदस्य खोजें","Search members")}),
          q&&ce("button",{type:"button","aria-label":T("साफ़ करें","Clear"),onClick:()=>setQ("")},TmI("x",16))),
        ce("div",{className:"tmx-deps",role:"tablist","aria-label":T("विभाग","Departments")},
          depBtn("all",T("सभी विभाग","All departments"),"#315b24","group",total),
          TM_D.map(d=>depBtn(d[0],en?d[2]:d[1],d[3],d[4],cnt(d[0]))))),
      ce("div",{className:"tmx-main",ref:mr},
        ce("div",{className:"tmx-head",style:{"--c":cur?cur[3]:"#315b24"}},
          ce("span",{className:"tmx-bi"},TmIc(cur?cur[4]:"group",32)),
          ce("div",{className:"tmx-ht"},ce("h3",null,cur?(en?cur[2]:cur[1]):(ql?T("खोज परिणाम","Search results"):T("सभी विभाग","All departments"))),ce("p",null,cur?tmDesc(cur[0],en):T("सभी विभागों के सदस्य एक साथ।","Members of every department together."))),
          ce("span",{className:"tmx-pill"},TmI("users",16),base.length+" "+T("सदस्य","members"))),
        groups.length?groups.map(([d,ms])=>ce("section",{key:d[0],className:"tmx-grp",style:{"--c":d[3]}},
          showAll&&ce("header",{className:"tmx-gh"},ce("span",null,TmIc(d[4],20)),ce("h4",null,en?d[2]:d[1]),ce("em",null,ms.length),ce("button",{type:"button",onClick:()=>setTab(d[0])},T("केवल यही देखें","View only")+" →")),
          ce("div",{className:"tmx-list"},ms.map(m=>ce(TmMember,{key:m.id,m:m,d:d,en:en,chip:!1}))))):
          ce("div",{className:"tmx-empty"},ce("b",null,T("कोई सदस्य नहीं मिला","No members found")),ce("p",null,q?T("दूसरा नाम या नंबर आज़माएँ।","Try another name or number."):T("इस विभाग में अभी कोई सदस्य नहीं है।","No members in this department yet.")),q&&ce("button",{type:"button",className:"tmx-clear",onClick:()=>setQ("")},T("खोज साफ़ करें","Clear search"))))))
}

