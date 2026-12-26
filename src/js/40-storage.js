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
function tidyStory(s){if(!s||!s.title)return s;
  const lg=s.lang,girl=s.kid?.gender==="girl",letters=s.cat==="letters",one=!(s.kids2||[]).length;
  const was=[s.kid?.name||"",...(s.kids2||[]).map(x=>x?.name||"")],now=was.map(x=>spell(x,lg)||x),n=now[0];
  const swap=was.map((x,i)=>x&&x!==now[i]?[new RegExp("(^|[^\\p{L}])"+reEsc(x)+"(?![\\p{L}])","giu"),now[i]]:0).filter(Boolean);
  // stories made before 26.12.2026: a child called Anna, Finn, Elsa ... was renamed "Lumo" by mistake
  const lumo=was[0]&&new RegExp("^(?:"+IP_NAMES.source.replace(/^\\b|\\b$/g,"")+")$","i").test(was[0])&&!(s.pages||[]).some(p=>String(p?.text||"").includes(was[0]));
  const girls=[s.kid,...(s.kids2||[])].map((x,i)=>x&&x.gender==="girl"?now[i]:"").filter(Boolean);
  const fx=v=>{if(typeof v!=="string")return v;
    if(n){if(one&&lg==="en")v=v.replace(/\bthe child\b/gi,n);if(lumo)v=v.replace(/\bLumo\b/g,n);
      v=v.replace(/[\u0647\u062D]ERO/g,"HERO").replace(/هيرو/g,"HERO").replace(/HERO([23])/g,(m,i)=>now[i-1]||n).replace(/HERO/g,n)}
    swap.forEach(([re,to])=>{v=v.replace(re,(m,a)=>a+to)});
    v=slips(v,lg,girl,was.join(" ")).replace(new RegExp("\\S*"+FOREIGN.source+"+\\S*","g"),"").replace(/ {2,}/g," ");
    return fixQ(agreeAr(tidyAr(v,lg,letters),lg==="ar"?girls:[]),lg)};
  const o={...s,title:fx(s.title),subtitle:fx(s.subtitle),description:fx(s.description)};if(s.moral)o.moral=fx(s.moral);
  if(s.kid)o.kid={...s.kid,name:n};if(s.kids2)o.kids2=s.kids2.map((x,i)=>({...x,name:now[i+1]}));
  if(o.pages)o.pages=o.pages.map(p=>p&&p.text?{...p,text:fx(p.text)}:p);
  const Q={ar:"هل تعرف ماذا حدث بعد ذلك؟",de:"Was glaubst du, was dann passiert?"}[o.lang],kk=(cache.kids||[]).find(x=>x.id===o.kidId),lat=o.lang!=="ar"||!isAr(n)?"":((kk&&kk.nameLat)||"").replace(/[^A-Za-z]/g,"");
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
