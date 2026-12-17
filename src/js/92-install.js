/* ============ Install as an app (phone, tablet, computer) ============ */
const IT={
 en:{btn:"Install the app",t:"Install StoryMe on this device",go:"Install now",x:"Close",done:"The app is already installed on this device",
  ios:["Tap the Share button <b>⬆︎</b> at the bottom of Safari","Choose <b>Add to Home Screen</b>","Tap <b>Add</b> – StoryMe appears as an app icon"],
  iosChrome:["Tap the Share button <b>⬆︎</b> at the top, next to the address","Scroll down and choose <b>Add to Home Screen</b>","Tap <b>Add</b> – StoryMe appears as an app icon"],
  iosOther:["Tap the menu <b>⋯</b> and choose <b>Open in Safari</b>","In Safari tap Share <b>⬆︎</b> → <b>Add to Home Screen</b>"],
  iosNote:"Apple does not allow a one-tap install button on iPhone – it takes these 3 quick taps.",
  android:["Tap <b>Install now</b> below","Or: open the browser menu <b>⋮</b> → <b>Install app</b> / <b>Add to Home screen</b>"],
  desktop:["Click <b>Install now</b> below","Or: click the install icon <b>⊕</b> at the right of the address bar (Chrome / Edge)"],
  mac:["In Safari: menu <b>File</b> → <b>Add to Dock</b>","In Chrome / Edge: the install icon <b>⊕</b> in the address bar"],
  firefox:["Firefox cannot install web apps on computers","Open this page in <b>Chrome</b> or <b>Edge</b>, then click the install icon <b>⊕</b> in the address bar"]},
 de:{btn:"App installieren",t:"StoryMe auf diesem Gerät installieren",go:"Jetzt installieren",x:"Schließen",done:"Die App ist auf diesem Gerät schon installiert",
  ios:["Tippe unten in Safari auf Teilen <b>⬆︎</b>","Wähle <b>Zum Home-Bildschirm</b>","Tippe auf <b>Hinzufügen</b> – StoryMe erscheint als App-Symbol"],
  iosChrome:["Tippe oben neben der Adresse auf Teilen <b>⬆︎</b>","Nach unten scrollen und <b>Zum Home-Bildschirm</b> wählen","Tippe auf <b>Hinzufügen</b> – StoryMe erscheint als App-Symbol"],
  iosOther:["Tippe auf das Menü <b>⋯</b> und wähle <b>In Safari öffnen</b>","In Safari: Teilen <b>⬆︎</b> → <b>Zum Home-Bildschirm</b>"],
  iosNote:"Apple erlaubt auf dem iPhone keinen Ein-Klick-Installieren-Knopf – es sind diese 3 kurzen Schritte.",
  android:["Tippe unten auf <b>Jetzt installieren</b>","Oder: Browser-Menü <b>⋮</b> → <b>App installieren</b> / <b>Zum Startbildschirm</b>"],
  desktop:["Klicke unten auf <b>Jetzt installieren</b>","Oder: das Installieren-Symbol <b>⊕</b> rechts in der Adresszeile (Chrome / Edge)"],
  mac:["In Safari: Menü <b>Ablage</b> → <b>Zum Dock hinzufügen</b>","In Chrome / Edge: das Installieren-Symbol <b>⊕</b> in der Adresszeile"],
  firefox:["Firefox kann am Computer keine Web-Apps installieren","Öffne die Seite in <b>Chrome</b> oder <b>Edge</b> und klicke auf <b>⊕</b> in der Adresszeile"]},
 ar:{btn:"ثبّت التطبيق",t:"ثبّت StoryMe على هذا الجهاز",go:"ثبّت الآن",x:"إغلاق",done:"التطبيق مثبّت على هذا الجهاز",
  ios:["اضغط زر المشاركة <b>⬆︎</b> أسفل متصفح Safari","اختر <b>إضافة إلى الشاشة الرئيسية</b>","اضغط <b>إضافة</b> – سيظهر StoryMe كأيقونة تطبيق"],
  iosChrome:["اضغط زر المشاركة <b>⬆︎</b> في الأعلى بجانب العنوان","انزل للأسفل واختر <b>إضافة إلى الشاشة الرئيسية</b>","اضغط <b>إضافة</b> – سيظهر StoryMe كأيقونة تطبيق"],
  iosOther:["اضغط القائمة <b>⋯</b> واختر <b>فتح في Safari</b>","في Safari اضغط مشاركة <b>⬆︎</b> ← <b>إضافة إلى الشاشة الرئيسية</b>"],
  iosNote:"آبل لا تسمح بزر تثبيت بضغطة واحدة على الآيفون – تحتاج هذه الضغطات الثلاث فقط.",
  android:["اضغط <b>ثبّت الآن</b> في الأسفل","أو: قائمة المتصفح <b>⋮</b> ← <b>تثبيت التطبيق</b> / <b>إضافة إلى الشاشة الرئيسية</b>"],
  desktop:["اضغط <b>ثبّت الآن</b> في الأسفل","أو: أيقونة التثبيت <b>⊕</b> على يمين شريط العنوان (Chrome / Edge)"],
  mac:["في Safari: قائمة <b>ملف</b> ← <b>إضافة إلى Dock</b>","في Chrome / Edge: أيقونة التثبيت <b>⊕</b> في شريط العنوان"],
  firefox:["Firefox لا يثبّت تطبيقات الويب على الكمبيوتر","افتح الصفحة في <b>Chrome</b> أو <b>Edge</b> واضغط <b>⊕</b> في شريط العنوان"]}};
let INST_EVT=null;
const isApp=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
function instKind(){const ua=navigator.userAgent;
  const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  if(ios)return /Instagram|FBAN|FBAV|Snapchat|TikTok|Line\//.test(ua)?"iosOther":/CriOS|FxiOS|EdgiOS/.test(ua)?"iosChrome":"ios";
  if(/Android/.test(ua))return "android";
  if(/Firefox/.test(ua))return "firefox";
  if(/Macintosh/.test(ua)&&/Safari/.test(ua)&&!/Chrome|Edg/.test(ua))return "mac";
  return "desktop"}
function instTxt(){return IT[L]||IT.en}
function instUI(){const b=$("#instBtn");if(!b)return;b.hidden=isApp();$("#instBtnT").textContent=instTxt().btn}
function openInst(){const x=instTxt(),k=instKind();
  $("#instT").textContent=isApp()?x.done:x.t;
  $("#instSteps").innerHTML=isApp()?"":x[k].filter((s,j)=>!(j===0&&!INST_EVT&&(k==="android"||k==="desktop"))).map(s=>`<li>${INST_EVT?s:s.replace(/^(Or|Oder|أو): /,"")}</li>`).join("")+(k.startsWith("ios")?`<p class="muted" style="margin:6px 0 0;font-size:13px;color:#6b6585;list-style:none">${x.iosNote}</p>`:"");
  const go=$("#instGo");go.textContent=x.go;go.hidden=!INST_EVT;$("#instX").textContent=x.x;
  const sh=$("#instSheet");sh.dir=L==="ar"?"rtl":"ltr";sh.hidden=false;(INST_EVT?go:$("#instX")).focus()}
addEventListener("beforeinstallprompt",e=>{e.preventDefault();INST_EVT=e;if(!$("#instSheet").hidden)$("#instGo").hidden=false});
addEventListener("appinstalled",()=>{INST_EVT=null;$("#instSheet").hidden=true;instUI()});
$("#instBtn").addEventListener("click",openInst);
$("#instX").addEventListener("click",()=>$("#instSheet").hidden=true);
$("#instSheet").addEventListener("click",e=>{if(e.target.id==="instSheet")e.target.hidden=true});
addEventListener("keydown",e=>{if(e.key==="Escape")$("#instSheet").hidden=true});
$("#instGo").addEventListener("click",async()=>{if(!INST_EVT)return;INST_EVT.prompt();await INST_EVT.userChoice.catch(()=>{});INST_EVT=null;$("#instSheet").hidden=true});
if("serviceWorker" in navigator&&location.protocol==="https:")addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
instUI();$("#lang").addEventListener("change",instUI);

/* Auto update: installed apps and long-open tabs keep the old page. Check for a new version when the app comes back to the front,
   every 15 minutes and 5 s after start. Reload by itself when nothing is in progress; otherwise show a small "update" button. */
(function(){const me=(document.querySelector('script[src*="app.js?v="]')||{}).src||"";const cur=me.split("v=")[1];if(!cur)return;let busy=false;
  const lang=document.documentElement.lang||"ar";
  const quiet=()=>{const rd=document.getElementById("reader");return !(rd&&!rd.hidden)&&!/^#(create|admin)/.test(location.hash)};
  const btn=()=>{if(document.getElementById("updBtn"))return;const b=document.createElement("button");b.id="updBtn";b.type="button";b.textContent=t("updT");
    Object.assign(b.style,{position:"fixed",zIndex:60,left:"50%",transform:"translateX(-50%)",bottom:"calc(96px + env(safe-area-inset-bottom))",background:"#7c6cf0",color:"#fff",border:0,borderRadius:"999px",padding:"10px 18px",font:"700 15px inherit",boxShadow:"0 6px 20px rgba(0,0,0,.3)"});
    b.onclick=()=>location.reload();document.body.appendChild(b)};
  async function chk(){if(busy||!navigator.onLine)return;busy=true;try{
    const h=await (await fetch("/"+lang+"/?u="+Date.now(),{cache:"no-store"})).text();const m=h.match(/app\.js\?v=([a-z0-9]+)/);
    if(m&&m[1]!==cur){try{const r=await navigator.serviceWorker?.getRegistration();r&&r.update()}catch(e){}
      let tried="";try{tried=sessionStorage.getItem("sm_upd")||""}catch(e){}
      if(quiet()&&tried!==m[1]){try{sessionStorage.setItem("sm_upd",m[1])}catch(e){}location.reload()}else btn()}
  }catch(e){}busy=false}
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)chk()});setInterval(chk,15*60*1000);setTimeout(chk,5000)})();
