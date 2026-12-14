/* ============ Install as an app (phone, tablet, computer) ============ */
const IT={
 en:{btn:"Install the app",t:"Install StoryMe on this device",go:"Install now",x:"Close",done:"The app is already installed on this device",
  ios:["Tap the Share button <b>⬆︎</b> at the bottom of Safari","Choose <b>Add to Home Screen</b>","Tap <b>Add</b> – StoryMe appears as an app icon"],
  iosOther:["Open this page in <b>Safari</b> (on iPhone and iPad only Safari can install apps)","Then tap Share <b>⬆︎</b> → <b>Add to Home Screen</b>"],
  android:["Tap <b>Install now</b> below","Or: open the browser menu <b>⋮</b> → <b>Install app</b> / <b>Add to Home screen</b>"],
  desktop:["Click <b>Install now</b> below","Or: click the install icon <b>⊕</b> at the right of the address bar (Chrome / Edge)"],
  mac:["In Safari: menu <b>File</b> → <b>Add to Dock</b>","In Chrome / Edge: the install icon <b>⊕</b> in the address bar"],
  firefox:["Firefox cannot install web apps on computers","Open this page in <b>Chrome</b> or <b>Edge</b>, then click the install icon <b>⊕</b> in the address bar"]},
 de:{btn:"App installieren",t:"StoryMe auf diesem Gerät installieren",go:"Jetzt installieren",x:"Schließen",done:"Die App ist auf diesem Gerät schon installiert",
  ios:["Tippe unten in Safari auf Teilen <b>⬆︎</b>","Wähle <b>Zum Home-Bildschirm</b>","Tippe auf <b>Hinzufügen</b> – StoryMe erscheint als App-Symbol"],
  iosOther:["Öffne diese Seite in <b>Safari</b> (auf iPhone und iPad kann nur Safari Apps installieren)","Dann Teilen <b>⬆︎</b> → <b>Zum Home-Bildschirm</b>"],
  android:["Tippe unten auf <b>Jetzt installieren</b>","Oder: Browser-Menü <b>⋮</b> → <b>App installieren</b> / <b>Zum Startbildschirm</b>"],
  desktop:["Klicke unten auf <b>Jetzt installieren</b>","Oder: das Installieren-Symbol <b>⊕</b> rechts in der Adresszeile (Chrome / Edge)"],
  mac:["In Safari: Menü <b>Ablage</b> → <b>Zum Dock hinzufügen</b>","In Chrome / Edge: das Installieren-Symbol <b>⊕</b> in der Adresszeile"],
  firefox:["Firefox kann am Computer keine Web-Apps installieren","Öffne die Seite in <b>Chrome</b> oder <b>Edge</b> und klicke auf <b>⊕</b> in der Adresszeile"]},
 ar:{btn:"ثبّت التطبيق",t:"ثبّت StoryMe على هذا الجهاز",go:"ثبّت الآن",x:"إغلاق",done:"التطبيق مثبّت على هذا الجهاز",
  ios:["اضغط زر المشاركة <b>⬆︎</b> أسفل متصفح Safari","اختر <b>إضافة إلى الشاشة الرئيسية</b>","اضغط <b>إضافة</b> – سيظهر StoryMe كأيقونة تطبيق"],
  iosOther:["افتح هذه الصفحة في <b>Safari</b> (على الآيفون والآيباد فقط Safari يثبّت التطبيقات)","ثم اضغط مشاركة <b>⬆︎</b> ← <b>إضافة إلى الشاشة الرئيسية</b>"],
  android:["اضغط <b>ثبّت الآن</b> في الأسفل","أو: قائمة المتصفح <b>⋮</b> ← <b>تثبيت التطبيق</b> / <b>إضافة إلى الشاشة الرئيسية</b>"],
  desktop:["اضغط <b>ثبّت الآن</b> في الأسفل","أو: أيقونة التثبيت <b>⊕</b> على يمين شريط العنوان (Chrome / Edge)"],
  mac:["في Safari: قائمة <b>ملف</b> ← <b>إضافة إلى Dock</b>","في Chrome / Edge: أيقونة التثبيت <b>⊕</b> في شريط العنوان"],
  firefox:["Firefox لا يثبّت تطبيقات الويب على الكمبيوتر","افتح الصفحة في <b>Chrome</b> أو <b>Edge</b> واضغط <b>⊕</b> في شريط العنوان"]}};
let INST_EVT=null;
const isApp=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
function instKind(){const ua=navigator.userAgent;
  const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  if(ios)return /CriOS|FxiOS|EdgiOS|Instagram|FBAN|FBAV/.test(ua)?"iosOther":"ios";
  if(/Android/.test(ua))return "android";
  if(/Firefox/.test(ua))return "firefox";
  if(/Macintosh/.test(ua)&&/Safari/.test(ua)&&!/Chrome|Edg/.test(ua))return "mac";
  return "desktop"}
function instTxt(){return IT[L]||IT.en}
function instUI(){const b=$("#instBtn");if(!b)return;b.hidden=isApp();$("#instBtnT").textContent=instTxt().btn}
function openInst(){const x=instTxt(),k=instKind();
  $("#instT").textContent=isApp()?x.done:x.t;
  $("#instSteps").innerHTML=isApp()?"":x[k].map(s=>`<li>${s}</li>`).join("");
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
