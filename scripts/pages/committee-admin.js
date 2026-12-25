/* ===== Admin → Committee manager: department sidebar, department banner, member cards, add/edit dialog ===== */
function TmAdmin(){
  var en=useTmLang()==="en",h=n.createElement,T=(a,b)=>en?b:a,
  [L,setL]=Jt("shriHariTeam",TM_SEED()),[tab,setTab]=_(TM_D[0][0]),[open,setOpen]=_(false),[ed,setEd]=_(null),[q,setQ]=_(""),[dq,setDq]=_(""),[busy,setBusy]=_(false),fr=da(),
  E0=d=>({dept:d,name:"",nameEn:"",role:"",roleEn:"",mobile:"",photo:null}),[fm,setFm]=_(E0(TM_D[0][0])),
  set=(k,v)=>setFm(o=>({...o,[k]:v})),dd=id=>TM_D.find(x=>x[0]===id),by=id=>L.filter(m=>m.dept===id),
  ql=q.trim().toLowerCase(),dql=dq.trim().toLowerCase(),
  match=m=>!ql||(m.name+" "+(m.nameEn||tmTr(m.name))+" "+(m.role||"")+" "+(m.roleEn||"")+" "+(m.mobile||"")).toLowerCase().includes(ql),
  allMode=tab==="all"||!!ql,cur=tab==="all"?null:dd(tab),
  list=L.filter(m=>(allMode||m.dept===tab)&&match(m)),
  groups=TM_D.map(d=>[d,list.filter(m=>m.dept===d[0])]).filter(g=>g[1].length),
  openAdd=d=>{setEd(null);setFm(E0(d));setOpen(true)},close=()=>{setOpen(false);setEd(null)},
  openEdit=m=>{setEd(m.id);setFm({dept:m.dept,name:m.name,nameEn:m.nameEn||"",role:m.role||"",roleEn:m.roleEn||"",mobile:m.mobile||"",photo:m.photo||null});setOpen(true)},
  save=e=>{e.preventDefault();var nm=fm.name.trim();if(!nm){window.notifyToast(T("नाम लिखें","Enter a name"),"error");return}
    var rec={...fm,name:nm,nameEn:fm.nameEn.trim(),role:fm.role.trim(),roleEn:fm.roleEn.trim(),mobile:fm.mobile.trim()};
    ed?setL(l=>l.map(m=>m.id===ed?{...m,...rec}:m)):setL(l=>[...l,{id:"m"+Date.now(),...rec}]);
    window.notifyToast(ed?T("सदस्य अपडेट हो गया ✅","Member updated ✅"):T("सदस्य जुड़ गया ✅","Member added ✅"),"success");
    if(tab!=="all")setTab(rec.dept);close()},
  up=async f=>{if(!f)return;setBusy(true);try{set("photo",await jf(f,320))}catch(x){window.notifyToast(T("फोटो पढ़ने में समस्या","Could not read photo"),"error")}setBusy(false)},
  del=m=>{if(confirm(T("इस सदस्य को हटाएँ?","Delete this member?")+"\n"+tmName(m,en))){setL(l=>l.filter(x=>x.id!==m.id));window.notifyToast(T("सदस्य हटा दिया गया","Member deleted"))}},
  reset=()=>{if(confirm(T("पूरी सूची पोस्टर वाली मूल सूची पर लौटाएँ?","Restore the original committee list?")))setL(TM_SEED())},
  exp=()=>{var rows=[["Department","Name","Name (EN)","Role","Mobile"]].concat(L.map(m=>[dd(m.dept)[1],m.name,m.nameEn||tmTr(m.name),m.role,m.mobile])),csv="﻿"+rows.map(r=>r.map(c=>'"'+String(c||"").replace(/"/g,'""')+'"').join(",")).join("\n"),a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="gaushala-committee.csv";a.click()},
  fld=(lb,k,ph,req)=>h("label",{key:k},lb,h("input",{value:fm[k],required:!!req,placeholder:ph,onChange:e=>set(k,k==="mobile"?e.target.value.replace(/[^\d+ ]/g,"").slice(0,14):e.target.value)})),
  depBtn=(id,label,c,ic,k)=>h("button",{key:id,type:"button",className:"tmad-dep"+(tab===id?" on":""),style:{"--c":c},onClick:()=>setTab(id)},h("span",{className:"tmad-di"},TmIc(ic,18)),h("span",{className:"tmad-dn"},label),h("em",null,k));
  kt(()=>{if(!open)return;var k=e=>e.key==="Escape"&&close();document.addEventListener("keydown",k);var o=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{document.removeEventListener("keydown",k);document.body.style.overflow=o}},[open]);
  var card=(m,d)=>{var num=tmNum(m.mobile);return h("article",{key:m.id,className:"tmad-m",style:{"--c":d[3]}},
    h("div",{className:"tmad-mt"},
      m.photo?h("img",{className:"tmad-av",src:m.photo,alt:""}):h("span",{className:"tmad-av ini"},tmName(m,en).charAt(0)),
      h("div",{className:"tmad-id"},h("h4",null,tmName(m,en)),h("p",null,h("i",null),tmRole(m,en)||T("सेवादार","Sevadaar")),allMode&&h("small",null,en?d[2]:d[1])),
      h("div",{className:"tmad-ops"},
        h("button",{type:"button",className:"tmad-ib","aria-label":T("संपादित करें","Edit"),title:T("संपादित करें","Edit"),onClick:()=>openEdit(m)},TmI("edit",16)),
        h("button",{type:"button",className:"tmad-ib danger","aria-label":T("हटाएँ","Delete"),title:T("हटाएँ","Delete"),onClick:()=>del(m)},TmI("trash",16)))),
    h("div",{className:"tmad-num"},TmI("phone",16),num?h("b",null,num.show):h("em",null,T("नंबर उपलब्ध नहीं","Number not available"))),
    h("div",{className:"tmad-act"},
      num?h("a",{className:"tmad-call",href:num.tel},TmI("phone",17),T("कॉल","Call")):h("span",{className:"tmad-call off"},TmI("phone",17),T("कॉल","Call")),
      num?h("a",{className:"tmad-wa",href:num.wa,target:"_blank",rel:"noreferrer"},Gu.whatsapp,"WhatsApp"):h("span",{className:"tmad-wa off"},Gu.whatsapp,"WhatsApp")))};
  return h("div",{className:"tmad"},
    h("aside",{className:"tmad-side"},
      h("div",{className:"tmad-sh"},TmIc("group",18),h("b",null,T("विभाग","Departments"))),
      h("label",{className:"tmad-s"},TmI("search",16),h("input",{value:dq,onChange:e=>setDq(e.target.value),placeholder:T("विभाग खोजें...","Search department...")})),
      h("div",{className:"tmad-deps"},
        (!dql||T("सभी विभाग","All departments").toLowerCase().includes(dql)||"all".includes(dql))&&depBtn("all",T("सभी विभाग","All departments"),"#315b24","group",L.length),
        TM_D.filter(d=>!dql||(d[1]+" "+d[2]).toLowerCase().includes(dql)).map(d=>depBtn(d[0],en?d[2]:d[1],d[3],d[4],by(d[0]).length)))),
    h("div",{className:"tmad-main"},
      h("div",{className:"tmad-head",style:{"--c":cur?cur[3]:"#315b24"}},
        h("span",{className:"tmad-hi"},TmIc(cur?cur[4]:"group",34)),
        h("div",{className:"tmad-ht"},h("h2",null,cur?(en?cur[2]:cur[1]):T("सभी विभाग","All departments")),h("p",null,cur?tmDesc(cur[0],en):T("सभी विभागों के सदस्य","Members of every department"))),
        h("span",{className:"tmad-pill"},TmI("users",16),list.length+" "+T("सदस्य","Members"))),
      h("div",{className:"tmad-bar"},
        h("label",{className:"tmad-s grow"},TmI("search",16),h("input",{value:q,onChange:e=>setQ(e.target.value),placeholder:T("सदस्य या नंबर खोजें...","Search member...")})),
        h("button",{type:"button",className:"tmad-add",onClick:()=>openAdd(cur?cur[0]:TM_D[0][0])},TmI("plus",17),T("सदस्य जोड़ें","Add Member")),
        h("button",{type:"button",className:"tmad-sec",onClick:exp,title:T("CSV एक्सपोर्ट","Export CSV")},TmI("down",16),h("span",null,T("एक्सपोर्ट","Export"))),
        h("button",{type:"button",className:"tmad-sec",onClick:reset,title:T("मूल सूची","Reset list")},TmI("undo",16),h("span",null,T("रीसेट","Reset")))),
      groups.length?groups.map(([d,ms])=>h("section",{key:d[0],className:"tmad-grp",style:{"--c":d[3]}},
        allMode&&h("header",{className:"tmad-gh"},h("span",null,TmIc(d[4],18)),h("h3",null,en?d[2]:d[1]),h("em",null,ms.length)),
        h("div",{className:"tmad-grid"},ms.map(m=>card(m,d))))):
        h("div",{className:"tmad-empty"},h("b",null,T("कोई सदस्य नहीं","No members")),h("p",null,T("इस विभाग में अभी कोई सदस्य नहीं है।","No members in this department yet.")),h("button",{type:"button",className:"tmad-add",onClick:()=>openAdd(cur?cur[0]:TM_D[0][0])},TmI("plus",17),T("सदस्य जोड़ें","Add Member"))),
      open&&h("div",{className:"tmad-ov",onMouseDown:e=>{e.target===e.currentTarget&&close()}},
        h("form",{className:"tmad-form",onSubmit:save},
          h("div",{className:"tmad-fh"},h("h3",null,(ed?T("सदस्य संपादित करें","Edit member"):T("नया सदस्य जोड़ें","Add new member"))),h("button",{type:"button",className:"tmad-ib","aria-label":"Close",onClick:close},TmI("x",18))),
          h("div",{className:"tmad-fb"},
            h("div",{className:"tmad-ph"},fm.photo?h("img",{src:fm.photo,alt:""}):h("span",null,TmIc("group",30)),h("div",null,h("button",{type:"button",className:"tmad-sec",onClick:()=>fr.current&&fr.current.click()},busy?"...":T("फोटो चुनें","Choose photo")),fm.photo&&h("button",{type:"button",className:"tmad-sec",onClick:()=>set("photo",null)},T("हटाएँ","Remove"))),h("input",{ref:fr,type:"file",accept:"image/*",hidden:true,onChange:e=>{up(e.target.files&&e.target.files[0]);e.target.value=""}})),
            h("label",{key:"dept"},T("विभाग","Department"),h("select",{value:fm.dept,onChange:e=>set("dept",e.target.value)},TM_D.map(d=>h("option",{key:d[0],value:d[0]},en?d[2]:d[1])))),
            fld(T("नाम (हिंदी)","Name (Hindi)"),"name",T("जैसे: महेश जी सुमन","e.g. महेश जी सुमन"),true),fld(T("नाम (English) — खाली छोड़ें तो अपने आप बनेगा","Name (English) — auto if empty"),"nameEn","Mahesh Ji Suman"),fld(T("भूमिका / पद (हिंदी)","Role (Hindi)"),"role",T("जैसे: ऊर्जा मंत्री","e.g. ऊर्जा मंत्री")),fld(T("भूमिका (English)","Role (English)"),"roleEn","Energy Minister"),fld(T("मोबाइल (कॉल के लिए)","Mobile (for calling)"),"mobile","98XXXXXXXX")),
          h("div",{className:"tmad-fa"},h("button",{type:"button",className:"tmad-sec",onClick:close},T("रद्द करें","Cancel")),h("button",{className:"tmad-add",type:"submit"},ed?T("बदलाव सेव करें","Save changes"):T("सेव करें","Save")))))))
}

