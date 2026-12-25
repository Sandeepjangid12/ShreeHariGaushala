/* ==== Contact page (replaces the old contact section): banner + info | form | map ==== */
var CT_P={
  phone:"M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z",
  mail:"M3 6h18v12H3zM3 7l9 6 9-6",
  pin:"M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11zM12 12a2.4 2.4 0 100-4.8 2.4 2.4 0 000 4.8z",
  clock:"M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  user:"M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
  chat:"M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  send:"M21 3L10 14M21 3l-7 18-4-7-7-4z",
  nav:"M3 11l18-8-8 18-2-8z",
  arrow:"M5 12h14M13 6l6 6-6 6",
  tag:"M3 12V4h8l10 10-8 8zM7.5 7.5h.01",
  leaf:"M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l8-8"
};
function CtI(k,s){return n.createElement("svg",{viewBox:"0 0 24 24",width:s||20,height:s||20,fill:"none",stroke:"currentColor",strokeWidth:1.8,strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":"true",focusable:"false"},n.createElement("path",{d:CT_P[k]}))}
var CT_MAP="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3614.3539302175327!2d76.53101247578775!3d25.055990477802094!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x397001002e07e905%3A0xcf152015dfcb4883!2sShree%20hari%20gaushala!5e0!3m2!1sen!2sin!4v1793190866779!5m2!1sen!2sin";
var CT_GO="https://www.google.com/maps/search/?api=1&query=25.055990,76.531012";
function Np({onNotify:t}){
  var ce=n.createElement,en=useTmLang()==="en",T=(a,b)=>en?b:a,[ok,setOk]=_(!1),[err,setErr]=_(""),
  info=(ic,h,body)=>ce("li",{className:"ct-row"},ce("span",{className:"ct-ic"},CtI(ic,22)),ce("div",null,ce("b",null,h),body)),
  submit=e=>{
    e.preventDefault();var f=e.target,v=k=>(f.elements[k].value||"").trim();
    if(!/^[0-9]{10}$/.test(v("mobile").replace(/\s/g,""))){setErr(T("10 अंकों का सही मोबाइल नंबर लिखें","Enter a valid 10-digit mobile number"));return}
    setErr("");window.__contact(f);setOk(!0);t&&t(T("आपका संदेश भेज दिया गया 🙏","Your message has been sent 🙏"))
  },
  field=(ic,label,input)=>ce("label",{className:"ct-f"},ce("span",{className:"ct-l"},label,ce("i",null," *")),ce("span",{className:"ct-in"},ce("span",{className:"ct-fi"},CtI(ic,18)),input));
  return ce("section",{id:"contact",className:"section contact ct-sec"},
    ce("div",{className:"ct-hero"},
      ce("div",{className:"ct-hero-txt"},
        ce("span",{className:"ct-kick"},T("संपर्क करें","GET IN TOUCH")),
        ce("h2",null,T("संपर्क करें","Contact Us")),
        ce("p",null,T("हम आपसे सुनने के लिए हमेशा तैयार हैं। सेवा, सहयोग, दान या गौशाला से जुड़ी किसी भी जानकारी के लिए बेझिझक संपर्क करें।","We are always happy to hear from you. For seva, support, visit, donation or any information related to Shree Hari Gaushala, feel free to reach out.")),
        ce("span",{className:"ct-orn","aria-hidden":"true"},ce("i",null),CtI("leaf",22),ce("i",null))),
      ce("figure",{className:"ct-hero-img"},ce("img",{src:"/assets/contact-cows.jpg",alt:T("गौशाला की गायें","Cows at the gaushala"),loading:"lazy"}),
        ce("figcaption",null,T("गो सेवा ही सच्ची सेवा है","Gau Seva Hi Sachi Seva Hai")))),
    ce("div",{className:"ct-grid"},
      ce("article",{className:"ct-card ct-info"},
        ce("h3",null,T("संपर्क जानकारी","Contact Information")),
        ce("p",{className:"ct-sub"},T("नीचे दिए गए किसी भी माध्यम से हमसे जुड़ें। हम जल्द ही उत्तर देंगे।","Reach out to us through any of the following channels. We will get back to you soon.")),
        ce("ul",null,
          info("phone",T("फ़ोन","Phone"),ce("p",null,ce("a",{href:"tel:+917597081259"},"+91 7597081259"))),
          info("mail",T("ईमेल","Email"),ce("p",null,ce("a",{href:"mailto:info@shriharigaushala.in"},"info@shriharigaushala.in"),ce("br"),ce("a",{href:"mailto:shriharigaushala8@gmail.com"},"shriharigaushala8@gmail.com"))),
          info("pin",T("पता","Address"),ce("p",null,T("श्री हरि गौशाला","Shree Hari Gaushala"),ce("br"),T("राजस्थान, भारत","Rajasthan, India"),ce("br"),ce("a",{className:"ct-link",href:CT_GO,target:"_blank",rel:"noreferrer"},T("नक्शे में खोलें","Open in Maps")," →"))),
          info("clock",T("दर्शन का समय","Visiting Hours"),ce("p",null,T("प्रातः: 8:00 – 12:00","Morning: 8:00 AM – 12:00 PM"),ce("br"),T("सायं: 4:00 – 8:00","Evening: 4:00 PM – 8:00 PM"))))),
      ce("article",{className:"ct-card ct-form"},
        ok?ce("div",{className:"ct-done"},ce("span",null,"✓"),ce("h3",null,T("धन्यवाद!","Thank you!")),ce("p",null,T("आपका संदेश सफलतापूर्वक भेज दिया गया है। हम जल्द संपर्क करेंगे।","Your message has been sent. We will contact you soon.")),ce("button",{type:"button",className:"ct-btn alt",onClick:()=>setOk(!1)},T("एक और संदेश भेजें","Send another message"))):
        ce("form",{onSubmit:submit,noValidate:!1},
          ce("header",null,ce("div",null,ce("h3",null,T("हमें संदेश भेजें","Send Us a Message")),ce("p",{className:"ct-sub"},T("नीचे फ़ॉर्म भरें, हम जल्द से जल्द उत्तर देंगे।","Fill in the form below and we will get back to you as soon as possible."))),ce("span",{className:"ct-env","aria-hidden":"true"},CtI("mail",34))),
          ce("div",{className:"ct-two"},
            field("user",T("आपका नाम","Your Name"),ce("input",{name:"name",required:!0,maxLength:100,autoComplete:"name",placeholder:T("अपना नाम लिखें","Enter your name")})),
            field("phone",T("मोबाइल नंबर","Phone Number"),ce("input",{name:"mobile",required:!0,type:"tel",inputMode:"numeric",maxLength:14,autoComplete:"tel",placeholder:T("10 अंकों का मोबाइल नंबर","10 digit mobile number")}))),
          ce("div",{className:"ct-two"},
            field("mail",T("ईमेल पता","Email Address"),ce("input",{name:"email",required:!0,type:"email",maxLength:160,autoComplete:"email",placeholder:"you@example.com"})),
            field("tag",T("विषय","Subject"),ce("select",{name:"subject",required:!0,defaultValue:""},ce("option",{value:"",disabled:!0},T("विषय चुनें","Select a subject")),
              [["सेवा / सहयोग","Seva / Support"],["दान","Donation"],["गौशाला दर्शन","Visit the Gaushala"],["अन्य","Other"]].map(o=>ce("option",{key:o[1],value:o[1]},en?o[1]:o[0]))))),
          field("chat",T("संदेश","Message"),ce("textarea",{name:"message",required:!0,rows:4,maxLength:3000,placeholder:T("अपना संदेश यहाँ लिखें…","Write your message here…")})),
          err&&ce("p",{className:"ct-err",role:"alert"},err),
          ce("button",{className:"ct-btn",type:"submit"},CtI("send",19),T("संदेश भेजें","Send Message")),
          ce("p",{className:"ct-note"},T("संदेश भेजकर आप हमारी टीम द्वारा संपर्क किए जाने के लिए सहमत होते हैं।","By sending this message, you agree to be contacted by our team.")))),
      ce("article",{className:"ct-card ct-map"},
        ce("header",null,ce("span",{className:"ct-ic sm"},CtI("pin",20)),ce("div",null,ce("h3",null,T("हमारी लोकेशन","Our Location")),ce("p",{className:"ct-sub"},T("गौशाला आइए और दिव्य सेवा का अनुभव कीजिए।","Visit our gaushala and experience the divine seva.")))),
        ce("div",{className:"ct-frame"},ce("iframe",{src:CT_MAP,title:"Shree Hari Gaushala map",loading:"lazy",allowFullScreen:!0,referrerPolicy:"strict-origin-when-cross-origin"})),
        ce("a",{className:"ct-go",href:CT_GO,target:"_blank",rel:"noreferrer"},CtI("nav",18),T("गूगल मैप्स पर रास्ता देखें","Get Directions on Google Maps"),CtI("arrow",16)))));
}
