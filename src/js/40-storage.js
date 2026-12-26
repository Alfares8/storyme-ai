/* ============ Storage ============ */
let DB=null,UID=null;
// Firebase (free Spark plan). Paste the web config here to switch accounts on.
const FB_CONFIG={apiKey:"AIzaSyAfFlxX4ufK_QdPGRjmIZMbn3yIohWzSk0",authDomain:"storyme-ai-2746a.firebaseapp.com",projectId:"storyme-ai-2746a",storageBucket:"storyme-ai-2746a.firebasestorage.app",messagingSenderId:"508406796093",appId:"1:508406796093:web:18c482a5183e41ed79bf54"};
// (This web key is public by design; access is protected by the Firestore rules and the allowed domains.)
let FS=null,AUTH=null,USER=null,AUTH_READY=false,ME_READY=false;
const userCol=kind=>FS.collection("users").doc(USER.uid).collection(kind);
const LS={get(k){try{return JSON.parse(localStorage.getItem("sm_"+k)||"[]")}catch(e){return[]}},set(k,v){try{localStorage.setItem("sm_"+k,JSON.stringify(v))}catch(e){}}};
const cache={kids:[],stories:[]};
// Older stories: replace a left-over hero placeholder (HERO / هERO / هيرو) with the child's name,
// and hide a one-line description that is not in the story's language (shown only, not saved).
function tidyStory(s){if(!s||!s.title)return s;const n=(s.kid&&s.kid.name)||"";const one=!(s.kids2||[]).length;const fx=v=>typeof v==="string"&&n?(one&&s.lang==="en"?v.replace(/\bthe child\b/gi,n):v).replace(/[\u0647\u062D]ERO/g,"HERO").replace(/هيرو/g,"HERO").replace(/HERO([23])/g,(m,i)=>((s.kids2||[])[i-2]||{}).name||n).replace(/HERO/g,n):v;
  // stories made before 26.12.2026: a child called Anna, Finn, Elsa ... was renamed "Lumo" by mistake
  const was=n&&new RegExp("^(?:"+IP_NAMES.source.replace(/^\\b|\\b$/g,"")+")$","i").test(n)&&!(s.pages||[]).some(p=>p&&String(p.text||"").includes(n));
  if(was)s={...s,title:String(s.title).replace(/\bLumo\b/g,n),pages:(s.pages||[]).map(p=>p&&p.text?{...p,text:p.text.replace(/\bLumo\b/g,n)}:p)};
  const o={...s,title:fx(s.title),subtitle:fx(s.subtitle),description:fx(s.description)};
  if(o.pages)o.pages=o.pages.map(p=>p&&p.text?{...p,text:fx(p.text)}:p);
  const Q={ar:"هل تعرف ماذا حدث بعد ذلك؟",de:"Was glaubst du, was dann passiert?"}[o.lang],kk=(cache.kids||[]).find(x=>x.id===o.kidId),lat=o.lang!=="ar"||!n?"":((kk&&kk.nameLat)||"").replace(/[^A-Za-z]/g,"");
  if(o.pages&&(Q||lat))o.pages=o.pages.map(p=>p&&p.text?{...p,text:(Q?p.text.replace(/Can you guess what happen(?:ed|s) next\?/gi,Q):p.text).replace(lat.length>1?new RegExp("\\b"+lat+"\\b","g"):/$^/,n)}:p);
  const ar=/[\u0600-\u06FF]/;if(o.description&&(o.lang==="ar"?!ar.test(o.description):ar.test(o.description)))o.description="";return o}
async function load(kind){
  const tidy=a=>kind==="stories"?a.map(tidyStory):a;
  if(FS&&USER){try{const snap=await userCol(kind).get();cache[kind]=tidy(snap.docs.map(d=>({...d.data()})));return cache[kind]}catch(e){toast(t("e_net"))}}
  cache[kind]=tidy(LS.get(kind));return cache[kind];
}
async function put(kind,obj){
  const i=cache[kind].findIndex(x=>x.id===obj.id);if(i>=0)cache[kind][i]=obj;else cache[kind].unshift(obj);
  if(FS&&USER){try{await userCol(kind).doc(obj.id).set(obj);return}catch(e){toast(t("e_net"))}return}
  LS.set(kind,cache[kind]);
}
async function remove(kind,id){
  cache[kind]=cache[kind].filter(x=>x.id!==id);
  if(FS&&USER){try{await userCol(kind).doc(id).delete()}catch(e){toast(t("e_net"))}return}
  LS.set(kind,cache[kind]);
}
