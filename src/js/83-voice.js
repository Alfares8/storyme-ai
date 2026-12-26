/* ============ Storyteller voice (read aloud) ============
   Free: uses the best voice already on the device (Siri, Google, Microsoft Natural).
   Reads sentence by sentence like a storyteller: warm narrator, slightly brighter voice for
   what characters say, excited "!" lines, little pauses, the sentence being read lights up,
   a soft music box in the background and a gentle "ding" between pages. */
const VT={
  en:{voice:"Voice",music:"Music",kid:"Child voice",auto:"Best voice",none:"No {l} voice on this device",help:"How to add a {l} voice",
    lang:{ar:"Arabic",de:"German",en:"English"},
    ios:"iPhone/iPad: Settings → Accessibility → Spoken Content → Voices → {l} → download a voice. Then reopen the story.",
    android:"Android: Settings → System → Languages → Text-to-speech → Google → Install voice data → {l}. Then reopen the story.",
    win:"Windows: Settings → Time & language → Speech → Add voices → {l}. Tip: the Microsoft Edge browser has very natural voices, including the child voice “Ana”.",
    mac:"Mac: System Settings → Accessibility → Spoken Content → System voice → Manage voices → {l}."},
  de:{voice:"Stimme",music:"Musik",kid:"Kinderstimme",auto:"Beste Stimme",none:"Keine {l} Stimme auf diesem Gerät",help:"So fügst du eine {l} Stimme hinzu",
    lang:{ar:"arabische",de:"deutsche",en:"englische"},
    ios:"iPhone/iPad: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Sprache wählen → Stimme laden. Danach die Geschichte neu öffnen.",
    android:"Android: Einstellungen → System → Sprachen → Sprachausgabe → Google → Sprachdaten installieren. Danach die Geschichte neu öffnen.",
    win:"Windows: Einstellungen → Zeit und Sprache → Spracherkennung → Stimmen hinzufügen. Tipp: Der Browser Microsoft Edge hat sehr natürliche Stimmen, auch die Kinderstimme „Gisela“.",
    mac:"Mac: Systemeinstellungen → Bedienungshilfen → Gesprochene Inhalte → Systemstimme → Stimmen verwalten."},
  ar:{voice:"الصوت",music:"موسيقى",kid:"صوت طفل",auto:"أفضل صوت",none:"لا يوجد صوت للغة {l} على هذا الجهاز",help:"كيف أضيف صوتًا للغة {l}",
    lang:{ar:"العربية",de:"الألمانية",en:"الإنجليزية"},
    ios:"آيفون/آيباد: الإعدادات ← تسهيلات الاستخدام ← المحتوى المنطوق ← الأصوات ← اختر اللغة ← حمّل صوتًا. ثم افتح القصة من جديد.",
    android:"أندرويد: الإعدادات ← النظام ← اللغات ← تحويل النص إلى كلام ← Google ← تثبيت بيانات الصوت ← اختر اللغة. ثم افتح القصة من جديد.",
    win:"ويندوز: الإعدادات ← الوقت واللغة ← الكلام ← إضافة أصوات. نصيحة: متصفح Microsoft Edge فيه أصوات طبيعية جدًا، منها صوت الطفلة «Ana» بالإنجليزية و«Gisela» بالألمانية.",
    mac:"ماك: إعدادات النظام ← تسهيلات الاستخدام ← المحتوى المنطوق ← صوت النظام ← إدارة الأصوات."}};
const vt=()=>VT[L]||VT.en;
/* Example stories: recorded with a natural storyteller voice (tools/voices.py), the same on every device.
   A story made by a parent is read by the best voice on the device. */
const REC="/voice/";let recT=null;const recA=typeof Audio==="function"?new Audio():null;if(recA)recA.preload="none";
const recOf=s=>s&&s.example&&recA?s.id+"-"+s.lang+"-":"";
const recOn=()=>!!recOf(RS)&&!kidOn()&&(pref("sm_narrator_"+RS.lang)||"rec")==="rec";
const recName={ar:"الراوي (صوت آلي طبيعي)",de:"Erzähler (KI-Stimme)",en:"Storyteller (AI voice)"};
const SS=("speechSynthesis" in window)?window.speechSynthesis:null;
try{SS&&SS.getVoices();SS&&SS.addEventListener&&SS.addEventListener("voiceschanged",()=>{if(RS&&!$("#reader").hidden)voiceUI()})}catch(e){}
const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};

// Real children's voices (Edge/Azure: Ana en-US, Maisie en-GB, Gisela de-DE) come first.
const KIDV=/\b(ana|maisie|gisela)\b|\bkid|child|kinder/i;
const isKid=v=>!!v&&KIDV.test(v.name+" "+(v.voiceURI||""));
const kidOn=()=>pref("sm_kidvoice")==="1";   // off unless the parent switches it on: the normal voice is a storyteller
// Calm, deep storyteller voices (men) in the three languages.
const NARR=/\b(conrad|killian|florian|markus|stefan|martin|yannick|viktor|christoph|bernd|ralf|klaus|kasper|hamed|shakir|maged|majed|majid|tarik|naayf|daniel|andrew|brian|christopher|guy|ryan|george|arthur|oliver|evan|nathan|tom|roger|steffan|english male)\b/i;
const isNarr=v=>!!v&&!isKid(v)&&NARR.test(v.name+" "+(v.voiceURI||""));
function voiceScore(v,lang){
  const l=(v.lang||"").toLowerCase().replace("_","-");if(!l.startsWith(lang))return null;
  const n=(v.name+" "+(v.voiceURI||"")).toLowerCase();let s=0;
  if(/natural|neural|online|premium|enhanced|wavenet|studio|siri/.test(n))s+=50;
  if(/google/.test(n))s+=20;if(/microsoft/.test(n))s+=8;
  if(/katja|amala|seraphina|zariyah|salma|laila|hoda|anna|marlene|vicki|petra|ava|jenny|aria|emma|samantha|karen|tessa|moira|majed|hamed/.test(n))s+=6;
  // Joke voices (Mac) are never used. "Compact" voices (the iPhone's built-in ones) stay, just lower.
  if(/grandpa|grandma|bad news|bells|bubbles|whisper|zarvox|trinoids|albert|jester|organ|cellos|wobble|boing|superstar|ralph|fred|junior/.test(n))return null;
  if(/compact|espeak|eloquence/.test(n))s-=40;
  if(lang==="ar"&&/sa|eg/.test(l))s+=2;
  if(isKid(v))s+=kidOn()?100:-60;                                       // child voice only when switched on
  else if(isNarr(v)&&!kidOn())s+=s>=50?30:10;                            // storyteller voice; a natural-sounding voice still beats a robotic one
  if(lang==="ar"&&/zariyah|salma|fatima|amany|laila|noura|hala|sana/.test(n))s+=12; // warm storyteller voices
  return s}
function voicesFor(lang){return SS?SS.getVoices().map(v=>[voiceScore(v,lang),v]).filter(x=>x[0]!==null).sort((a,b)=>b[0]-a[0]).map(x=>x[1]):[]}
function pickVoice(lang){const vs=voicesFor(lang),n=pref("sm_narrator_"+lang);return vs.find(v=>v.name===n)||vs[0]||null}

// The picker sits next to the Listen button; music on/off is remembered.
function voiceUI(){
  if(!RS||(!SS&&!recOf(RS)))return;let sel=$("#rVoice"),mu=$("#rMusic");
  if(!sel){sel=document.createElement("select");sel.id="rVoice";sel.className="ghost";sel.style.cssText="max-width:150px;padding:6px 8px;border-radius:999px";$("#rListen").after(sel);
    sel.onchange=()=>{pref("sm_narrator_"+RS.lang,sel.value);if(reading){stopReading();startReading()}}}
  if(!mu){mu=document.createElement("button");mu.id="rMusic";mu.className="ghost";mu.type="button";sel.after(mu);
    mu.onclick=()=>{const on=pref("sm_music")==="0";pref("sm_music",on?"1":"0");mu.classList.toggle("on",on);if(reading){on?musicOn():musicOff()}}}
  const rec=recOf(RS),vs=voicesFor(RS.lang).slice(0,15),cur=pickVoice(RS.lang),V=vt(),ln=V.lang[RS.lang]||RS.lang;
  sel.hidden=vs.length<1&&!rec;sel.setAttribute("aria-label",V.voice);
  let hb=$("#rVoiceHelp");
  if(!hb){hb=document.createElement("button");hb.id="rVoiceHelp";hb.className="ghost";hb.type="button";sel.after(hb);hb.onclick=voiceHelp}
  // iPhone/Chrome load the voice list late: ask again for a few seconds before saying "no voice".
  const none=!SS||SS.getVoices().length===0;clearTimeout(voiceUI.t);
  if(none&&(voiceUI.n=(voiceUI.n||0)+1)<20)voiceUI.t=setTimeout(()=>{if(RS&&!$("#reader").hidden)voiceUI()},300);else if(!none)voiceUI.n=0;
  hb.hidden=vs.length>0||none||!!rec;hb.textContent="🗣 "+V.none.replace("{l}",ln);
  $("#rListen").disabled=!rec&&vs.length<1&&!none;
  sel.innerHTML=(rec?`<option value="rec"${recOn()?" selected":""}>📖 ${esc(recName[L]||recName.en)}</option>`:"")+vs.map(v=>`<option value="${esc(v.name)}"${!recOn()&&cur&&v.name===cur.name?" selected":""}>${isKid(v)?"🧒":isNarr(v)?"📖":"🗣"} ${esc(v.name.replace(/Microsoft |Google |\(.*?\)|Online|Natural| - .*$/g,"").replace(/\s+/g," ").trim().slice(0,22)||v.name)}</option>`).join("");
  let kb=$("#rKid");
  if(!kb){kb=document.createElement("button");kb.id="rKid";kb.className="ghost";kb.type="button";mu.after(kb);
    kb.onclick=()=>{const on=!kidOn();pref("sm_kidvoice",on?"1":"0");pref("sm_narrator_"+RS.lang,"");kb.classList.toggle("on",on);voiceUI();if(reading){stopReading();startReading()}}}
  kb.textContent="🧒";kb.title=V.kid;kb.setAttribute("aria-label",V.kid);kb.classList.toggle("on",kidOn());kb.hidden=vs.length<1;
  mu.textContent="🎵";mu.title=vt().music;mu.setAttribute("aria-label",vt().music);mu.classList.toggle("on",pref("sm_music")!=="0");
}

function voiceHelp(){const V=vt(),ln=V.lang[RS?RS.lang:"ar"]||"",ua=navigator.userAgent;
  const k=/iPhone|iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?"ios":/Android/.test(ua)?"android":/Mac/.test(ua)?"mac":"win";
  ask(V.help.replace("{l}",ln)+"\n\n"+V[k].replace("{l}",ln),"OK").catch(()=>{})}
// voices arrive late on some phones: look again a few times
[600,1500,3500].forEach(ms=>setTimeout(()=>{try{if(RS&&!$("#reader").hidden)voiceUI()}catch(e){}},ms));
// Split a page into spoken pieces: quoted speech (character voice) and sentences (narrator).
const QUOTE=/(«[^»]*»|“[^”]*”|„[^“”]*[“”]|"[^"]*")/;
function pieces(text){
  const out=[];
  text.split(QUOTE).forEach(part=>{if(!part)return;
    if(QUOTE.test(part)&&/^[«“„"]/.test(part)){out.push({t:part,q:1});return}
    (part.match(/[^.!?؟…\n]+[.!?؟…]*[\s\n]*|[\s\n]+/g)||[part]).forEach(s=>s&&out.push({t:s,q:0}))});
  return out}

let reading=false,RD={},AC=null,MUS=null;
function audio(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==="suspended")AC.resume()}catch(e){AC=null}return AC}
function tone(f,t0,d,g){const a=audio();if(!a)return;const o=a.createOscillator(),v=a.createGain();o.type="sine";o.frequency.value=f;v.gain.setValueAtTime(0,t0);v.gain.linearRampToValueAtTime(g,t0+.02);v.gain.exponentialRampToValueAtTime(.0001,t0+d);o.connect(v).connect(a.destination);o.start(t0);o.stop(t0+d+.05)}
function ding(){const a=audio();if(!a)return;const t=a.currentTime;tone(1046.5,t,.5,.05);tone(1318.5,t+.12,.6,.045);tone(1568,t+.24,.8,.04)}
function musicOn(){const a=audio();if(!a||MUS||pref("sm_music")==="0")return;
  const scale=[523.25,587.33,659.25,783.99,880,1046.5,1174.66];let step=0;
  MUS=setInterval(()=>{const t=a.currentTime;const f=scale[(step*3+(step>>2))%scale.length];tone(f,t,1.4,.012);if(step%4===0)tone(f/2,t,2,.01);step++},620)}
function musicOff(){clearInterval(MUS);MUS=null}

function stopReading(){reading=false;clearTimeout(RD.h);if(recA){recA.onended=recA.ontimeupdate=recA.onerror=null;recA.pause()}try{SS&&SS.cancel()}catch(e){}musicOff();
  document.querySelectorAll("#pages .tx[data-plain]").forEach(p=>{p.textContent=p.dataset.plain;delete p.dataset.plain});
  $("#rListen").textContent=t("listen")}
/* Plays the recorded pages one after the other and lights up the sentence being read.
   The first play() happens inside the tap (iPhone). If a file is missing, the device voice reads instead. */
function playRec(i){
  if(!reading)return;
  if(i>=RS.pages.length){goPage(RS.pages.length+1);ding();RD.h=setTimeout(stopReading,1200);return}
  goPage(i+1);const key=recOf(RS)+(i+1),tx=$("#pages").children[i+1].querySelector(".tx"),list=pieces(RS.pages[i].text);let on=-1;
  if(tx){tx.dataset.plain=RS.pages[i].text;tx.innerHTML=list.map((p,j)=>`<span data-k="${j}">${esc(p.t)}</span>`).join("")}
  const light=()=>{const m=recT&&recT[key];let k=0;if(m)m.forEach((s,j)=>{if(recA.currentTime>=s-.05&&/[\p{L}\p{N}]/u.test(list[j]?.t||""))k=j});if(!tx||k===on)return;on=k;tx.querySelectorAll(".say").forEach(e=>e.classList.remove("say"));tx.querySelector(`[data-k="${k}"]`)?.classList.add("say")};
  recA.src=REC+key+".mp3";recA.ontimeupdate=light;
  recA.onended=()=>{if(tx&&tx.dataset.plain!=null){tx.textContent=tx.dataset.plain;delete tx.dataset.plain}ding();RD.h=setTimeout(()=>playRec(i+1),1500)};
  const fail=()=>{if(!reading)return;stopReading();if(SS&&voicesFor(RS.lang).length)startReading(true)};
  recA.onerror=fail;light();const pr=recA.play();pr&&pr.catch(e=>{if(e&&e.name!=="AbortError")fail()});
}
function startReading(device){
  if(!RS)return;
  if(recOn()&&device!==true){reading=true;$("#rListen").textContent=t("stop");musicOn();if(!recT)fetch(REC+"times.json").then(r=>r.json()).then(j=>{recT=j}).catch(()=>{});playRec(Math.min(Math.max(0,cur()-1),RS.pages.length-1));return}
  if(!SS)return;reading=true;$("#rListen").textContent=t("stop");musicOn();
  const code={ar:"ar-SA",de:"de-DE",en:"en-US"}[RS.lang]||"en-US",voice=pickVoice(RS.lang);
  const say=(i,k,list)=>{
    if(!reading)return;
    if(i>=RS.pages.length){goPage(RS.pages.length+1);ding();RD.h=setTimeout(stopReading,1200);return}
    const pg=$("#pages").children[i+1],tx=pg&&pg.querySelector(".tx");
    if(k===0){goPage(i+1);list=pieces(RS.pages[i].text);
      if(tx){tx.dataset.plain=RS.pages[i].text;tx.innerHTML=list.map((p,j)=>`<span data-k="${j}">${esc(p.t)}</span>`).join("")}}
    if(k>=list.length){if(tx){tx.textContent=tx.dataset.plain;delete tx.dataset.plain}ding();RD.h=setTimeout(()=>say(i+1,0),1900);return}
    const p=list[k],words=p.t.replace(/[«»“”„"]/g,"").trim();
    if(!words||!/[\p{L}\p{N}]/u.test(words)){say(i,k+1,list);return}
    const u=new SpeechSynthesisUtterance(words);u.lang=voice?voice.lang:code;if(voice)u.voice=voice;
    const ex=/!\s*$/.test(words),qu=/[?؟]\s*$/.test(words);
    const kid=kidOn(),real=isKid(voice),up=kid&&!real?.28:0,sp=kid?.04:0; // child mode: younger, livelier voice
    // Storyteller: slow and calm, close to the voice's own pitch (raising it a lot sounds artificial);
    // what characters say is a little brighter, so children hear who is speaking.
    u.rate=(p.q?.9:ex?.88:.84)+sp;
    u.pitch=Math.min(2,(p.q?1.1:ex?1.04:qu?1.03:.96)+up);
    u.volume=1;
    u.onstart=()=>{if(!tx)return;tx.querySelectorAll(".say").forEach(e=>e.classList.remove("say"));const s=tx.querySelector(`[data-k="${k}"]`);s&&s.classList.add("say")};
    u.onend=()=>{if(!reading)return;RD.h=setTimeout(()=>say(i,k+1,list),p.q?650:ex?600:480)};
    u.onerror=e=>{if(e.error!=="interrupted"&&e.error!=="canceled")stopReading()};
    SS.speak(u)};
  try{SS.cancel()}catch(e){}
  say(Math.max(0,cur()-1),0);   // first words start inside the tap (needed on iPhone)
}
$("#rListen").onclick=()=>{if(!RS)return;if(reading)stopReading();else startReading()};
