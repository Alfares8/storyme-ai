/* ============ Payments, credits, admin ============ */
// Plan prices and extra story instructions set on the admin page (visitors see them too).
fetch(IMG_API+"/config").then(r=>r.ok?r.json():{}).then(c=>{SM_CFG=c||{};if(typeof renderPay==="function")renderPay()}).catch(()=>{});
async function api(path,body){
  const h={"Content-Type":"application/json"};if(USER)h.Authorization="Bearer "+await USER.getIdToken();
  const r=await fetch(IMG_API+path,{method:body?"POST":"GET",headers:h,body:body?JSON.stringify(body):undefined});
  let d={};try{d=await r.json()}catch(e){}d.status=r.status;return d}
async function refreshMe(){
  try{
    const d=await api("/me");
    PAY_ON=d.status===200||d.status===401;try{localStorage.setItem("sm_pay",PAY_ON?"1":"0")}catch(e){}
    if(d.status===200){ME=d;TK=d.ticket}else{ME=null;TK=null}
  }catch(e){}
  ME_READY=!!USER||AUTH_READY;
  render();renderHuman();giftNote();
}
// A plan given as a gift by the owner: show a happy note once per gift.
function giftNote(){
  if(!ME||!ME.gift||!ME.giftUntil)return;let seen=null;try{seen=localStorage.getItem("sm_gift")}catch(e){}
  if(seen===String(ME.giftUntil))return;try{localStorage.setItem("sm_gift",String(ME.giftUntil))}catch(e){}
  const G={en:["You received a gift!","Your plan is now: {p}. {n} stories were added to your account. Valid until {d}.","Create a story"],
    de:["Du hast ein Geschenk bekommen!","Dein Tarif ist jetzt: {p}. {n} Geschichten wurden deinem Konto gutgeschrieben. Gültig bis {d}.","Geschichte erstellen"],
    ar:["وصلتك هدية!","باقتك الآن: {p}. أُضيف إلى رصيدك {n} من القصص. صالحة حتى {d}.","اصنع قصة"]}[L]||null;if(!G)return;
  const n=(ME.plans&&ME.plans[ME.plan]&&ME.plans[ME.plan].credits)||"";
  const el=document.createElement("div");el.id="giftSheet";el.setAttribute("role","dialog");el.dir=L==="ar"?"rtl":"ltr";
  el.style.cssText="position:fixed;inset:0;z-index:72;background:rgba(20,16,32,.55);display:grid;place-items:center;padding:16px";
  el.innerHTML=`<div style="background:#fff;color:#2b2640;border-radius:24px;max-width:420px;width:100%;padding:24px;text-align:center;display:grid;gap:12px;box-shadow:0 10px 40px rgba(0,0,0,.3)"><div style="font-size:54px">🎁</div><b style="font-size:21px">${G[0]}</b><p style="margin:0;line-height:1.7">${esc(G[1].replace("{p}",t("plans")[ME.plan]||ME.plan).replace("{n}",n).replace("{d}",new Date(ME.giftUntil).toLocaleDateString(L)))}</p><a class="btn" href="#create" id="giftGo">✨ ${G[2]}</a></div>`;
  document.body.append(el);el.addEventListener("click",e=>{if(e.target===el||e.target.id==="giftGo")el.remove()});
}
// Welcome stories: a Cloudflare Turnstile check (only when the worker asks for it).
let TS_LOADING=false;
function renderHuman(){
  const box=$("#humanBox");if(!box)return;const need=!!(ME&&ME.human&&ME.siteKey);box.hidden=!need;if(!need)return;
  if(!window.turnstile){if(!TS_LOADING){TS_LOADING=true;const sc=document.createElement("script");sc.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";sc.async=true;sc.onload=renderHuman;document.head.appendChild(sc)}return}
  const el=$("#tsBox");if(el.dataset.on)return;el.dataset.on="1";
  let tries=0;
  turnstile.render(el,{sitekey:ME.siteKey,language:L==="ar"?"ar-eg":L,
    callback:async token=>{const d=await api("/claim",{token});if(d.ok){toast(t("humanOk"));el.dataset.on="";el.innerHTML="";refreshMe()}else{report("claim",d.status+" "+(d.error||"")+" "+(d.codes||""));if(++tries<2){turnstile.reset(el)}else toast(t("e_gen"))}},
    "error-callback":e=>{report("turnstile",String(e));return false}});
}
function money(c){try{return new Intl.NumberFormat(L==="ar"?"ar-u-nu-latn":L,{style:"currency",currency:"EUR",minimumFractionDigits:c%100?2:0}).format(c/100)}catch(e){return "€"+(c/100).toFixed(2)}}
function renderPay(){
  visOfferUI();const on=PAY_ON;$("#offerBadge").hidden=!on||!!(ME&&ME.plan&&ME.plan!=="free");$("#betaN").hidden=on;$("#payConsentL").hidden=!(on&&ME&&ME.pay);
  document.querySelectorAll(".buy").forEach(b=>b.hidden=!on);
  const P=ME?.plans||SM_CFG.plans||{starter:{credits:5,amount:499},family:{credits:12,amount:999},single:{credits:1,amount:99}};
  document.querySelectorAll("[data-price]").forEach(e=>{const k=e.dataset.price;const a=k==="free"?0:(P[k]&&P[k].amount);if(a!=null)e.firstChild.nodeValue=money(a)});
  $("[data-i=pStartX]").textContent=t("pStartX").replace("{n}",P.starter.credits);
  $("[data-i=pFamX]").textContent=t("pFamX").replace("{n}",P.family.credits);
  $("[data-i=pOneX]").textContent=t("pOneX");
  $("[data-i=pFreeX]").textContent=t(on?"pFreeX":"pFreeD");
}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-buy]");if(!b)return;
  if(!USER){toast(t("needLogin"));openAuth("up");return}
  if(!ME||!ME.pay){toast(t("paySoon"));return}
  if(!$("#payConsent").checked){toast(t("payNeedConsent"));$("#payConsent").focus();return}
  b.disabled=true;try{const r=await api("/checkout",{plan:b.dataset.buy,lang:L});if(r.already){toast({ar:"عندك اشتراك فعّال – يمكنك إلغاؤه من هنا",de:"Du hast schon ein Abo – hier kannst du es kündigen",en:"You already have a subscription – you can cancel it here"}[L]||"");await new Promise(z=>setTimeout(z,1600))}if(r.url)location.href=r.url;else toast(t("e_gen"))}catch(err){toast(t("e_net"))}finally{b.disabled=false}});
$("#accPortal").onclick=async()=>{const r=await api("/portal",{});if(r.url)location.href=r.url;else toast(r.error==="no customer"?({ar:"هذه الباقة هدية – لا يوجد اشتراك مدفوع لإدارته",de:"Dieser Tarif ist ein Geschenk – es gibt kein bezahltes Abo",en:"This plan is a gift – there is no paid subscription to manage"}[L]||t("e_gen")):t("e_gen"))};
async function renderAdmin(){
  if(!ME||!ME.admin){if(ME_READY&&AUTH_READY)location.hash="#home";return}
  $("#admBack").textContent=(document.dir==="rtl"?"→ ":"← ")+t("acctT");
  $("#admUsers").innerHTML="<tr><td>…</td></tr>";
  let docs=[];try{docs=(await FS.collection("users").orderBy("created","desc").limit(300).get()).docs}catch(e){$("#admUsers").innerHTML=`<tr><td>${esc(e.code||e.message)}</td></tr>`;return}
  const us=docs.map(d=>{const o={uid:d.id,...d.data()};o.credits=(+o.credits||0)+((o.bonusUntil||0)>Date.now()?(+o.bonus||0):0);return o}),sum=(f)=>us.reduce((a,u)=>a+(+u[f]||0),0),paid=us.filter(u=>u.plan&&u.plan!=="free").length,day=Date.now()-864e5;
  const A=L==="ar"?["المستخدمون","جدد (24 ساعة)","المشتركون","القصص المصنوعة","قصص غير مستعملة","الإيميل","الباقة","الرصيد","القصص","منذ"]:L==="de"?["Nutzer","Neu (24 h)","Abonnenten","Erstellte Geschichten","Offene Guthaben","E-Mail","Tarif","Guthaben","Geschichten","Seit"]:["Users","New (24h)","Subscribers","Stories made","Credits open","Email","Plan","Credits","Stories","Since"];
  $("#admStats").innerHTML=[[A[0],us.length],[A[1],us.filter(u=>u.created>day).length],[A[2],paid],[A[3],sum("stories")],[A[4],sum("credits")]].map(([a,b])=>`<div><b>${a}</b><span style="display:block;font:900 30px Nunito,sans-serif">${b}</span></div>`).join("");
  const G=L==="ar"?["🎁 أهدِ باقة…","المبتدئة لمدة شهر","العائلة لمدة شهر","إلغاء الهدية","هدية حتى","هذا المستخدم يدفع اشتراكًا – لا يمكن تغييره هنا"]:L==="de"?["🎁 Tarif schenken…","Starter 1 Monat","Familie 1 Monat","Geschenk beenden","Geschenk bis","Zahlendes Abo – hier nicht änderbar"]:["🎁 Gift a plan…","Starter for 1 month","Family for 1 month","End gift","Gift until","Paying subscriber – can't change here"];
  const planCell=u=>esc(t("plans")[u.plan]||u.plan||"free")+(u.gift&&u.giftUntil>Date.now()?` <small class="muted">🎁 ${G[4]} ${new Date(u.giftUntil).toLocaleDateString(L)}</small>`:"");
  window.SM_G=G;
  $("#admUsers").innerHTML=`<tr><th>${A[5]}</th><th>${A[6]}</th><th>${A[7]}</th><th>${A[8]}</th><th>${A[9]}</th><th></th></tr>`+us.map(u=>`<tr><td dir="ltr">${esc(u.email||u.uid)}</td><td>${planCell(u)}</td><td>${+u.credits||0}</td><td>${+u.stories||0}</td><td>${new Date(u.created||0).toLocaleDateString(L)}</td><td><button class="alt" data-grant="${esc(u.uid)}" data-n="1">+1</button> <button class="alt" data-grant="${esc(u.uid)}" data-n="5">+5</button> <button class="ghost" data-grant="${esc(u.uid)}" data-n="-1">−1</button> <select data-gift="${esc(u.uid)}" aria-label="${G[0]}" style="max-width:150px"><option value="">${G[0]}</option><option value="starter">${G[1]}</option><option value="family">${G[2]}</option>${u.gift?`<option value="free">${G[3]}</option>`:""}</select></td></tr>`).join("");
  renderLogs();renderSubs(us);renderSettings();renderStats();
  const P=ME.plans||{};$("#admPlans").textContent="Plans: "+Object.entries(P).map(([k,p])=>`${k} ${(p.amount/100).toFixed(2)} € = ${p.credits} ${p.sub?"/ month":""}`).join(" · ");
}
// One box per plan (free, Starter 4.99, Family 9.99, single story 0.99) and the list of every payment.
async function renderSubs(us){
  const W=L==="ar"?["الاشتراكات حسب الباقة","سجل المدفوعات","مستخدم","مشتريات","لا يوجد بعد","المجانية","المبتدئة 4.99 €","العائلة 9.99 €","قصة واحدة 0.99 €","الوقت","الباقة","المبلغ","النوع","الإيميل","جديد","تجديد شهري","المجموع"]:L==="de"?["Abos nach Tarif","Zahlungen","Nutzer","Käufe","Noch keine","Kostenlos","Starter 4,99 €","Familie 9,99 €","Einzelne Geschichte 0,99 €","Zeit","Tarif","Betrag","Art","E-Mail","Neu","Monatl. Verlängerung","Summe"]:["Subscriptions by plan","Payments","users","purchases","None yet","Free","Starter €4.99","Family €9.99","Single story €0.99","Time","Plan","Amount","Kind","Email","New","Monthly renewal","Total"];
  $("#admSubsT").textContent=W[0];$("#admPayT").textContent=W[1];
  let pays=[];try{pays=(await FS.collection("logs").where("k","==","pay").limit(500).get()).docs.map(d=>d.data()).sort((a,b)=>b.at-a.at)}catch(e){pays=[]}
  const box=(title,color,count,unit,list,sum)=>`<div style="border:1px solid ${color};border-radius:14px;padding:12px"><b style="color:${color}">${title}</b><span style="display:block;font:900 28px Nunito,sans-serif">${count} <small style="font-size:13px">${unit}</small></span>${sum!=null?`<small class="muted">${W[16]}: ${(sum/100).toFixed(2)} €</small>`:""}<div style="max-height:150px;overflow:auto;font-size:12px;margin-top:6px" dir="ltr">${list.length?list.map(x=>esc(x)).join("<br>"):`<span class="muted">${W[4]}</span>`}</div></div>`;
  const isGift=u=>u.gift&&u.giftUntil>Date.now()&&!u.sub;
  const by=k=>us.filter(u=>k==="free"?((u.plan||"free")==="free"||isGift(u)):(u.plan===k&&!isGift(u)));
  const paySum=k=>pays.filter(p=>p.plan===k).reduce((a,p)=>a+(+p.amount||0),0);
  const singles=pays.filter(p=>p.plan==="single");
  $("#admSubs").innerHTML=box(W[5],"#94a3b8",by("free").length,W[2],by("free").slice(0,50).map(u=>(u.email||u.uid)+(isGift(u)?" 🎁":"")),null)
    +box(W[6],"#22c55e",by("starter").length,W[2],by("starter").map(u=>u.email||u.uid),paySum("starter"))
    +box(W[7],"#a78bfa",by("family").length,W[2],by("family").map(u=>u.email||u.uid),paySum("family"))
    +box(W[8],"#f59e0b",singles.length,W[3],singles.map(p=>(p.p||p.uid)+" · "+new Date(p.at).toLocaleDateString(L)),paySum("single"));
  $("#admPays").innerHTML=pays.length?`<tr><th>${W[9]}</th><th>${W[10]}</th><th>${W[11]}</th><th>${W[12]}</th><th>${W[13]}</th></tr>`+pays.slice(0,200).map(p=>`<tr><td>${new Date(p.at).toLocaleString(L,{day:"2-digit",month:"2-digit",year:"2-digit",hour:"2-digit",minute:"2-digit"})}</td><td>${esc((t("plans")||{})[p.plan]||p.plan||"")}</td><td>${((+p.amount||0)/100).toFixed(2)} €</td><td>${p.kind==="renewal"?W[15]:W[14]}</td><td dir="ltr">${esc(p.p||p.uid||"")}</td></tr>`).join(""):`<tr><td class="muted">${W[4]}</td></tr>`;
}
// Problems reported by the website and the picture server in the last 48 hours.
async function renderLogs(){
  const H=L==="ar"?["المشاكل (آخر 48 ساعة)","لا توجد مشاكل 🎉","الوقت","النوع","التفاصيل","الجهاز"]:L==="de"?["Probleme (48 Std.)","Keine Probleme 🎉","Zeit","Art","Details","Gerät"]:["Problems (48 h)","No problems 🎉","Time","Kind","Details","Device"];
  $("#admLogT").textContent=H[0];
  let docs=[];try{docs=(await FS.collection("logs").where("at",">",Date.now()-2*864e5).orderBy("at","desc").limit(80).get()).docs}catch(e){$("#admLogs").innerHTML=`<tr><td>${esc(e.code||e.message)}</td></tr>`;return}
  const dev=ua=>/iPhone|iPad/.test(ua||"")?"iPhone":/Android/.test(ua||"")?"Android":/Windows/.test(ua||"")?"Windows":/Mac/.test(ua||"")?"Mac":ua?"?":"server";
  docs=docs.filter(d=>d.data().k!=="pay");
  $("#admLogs").innerHTML=docs.length?`<tr><th>${H[2]}</th><th>${H[3]}</th><th>${H[4]}</th><th>${H[5]}</th></tr>`+docs.map(d=>{const o=d.data();return `<tr><td>${new Date(o.at).toLocaleString(L,{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</td><td>${esc(o.k||"")}</td><td dir="ltr" style="word-break:break-word">${esc(o.m||"")} <small class="muted">${esc(o.p||"")}</small></td><td>${dev(o.ua)}${o.app?" 📲":""}</td></tr>`}).join(""):`<tr><td>${H[1]}</td></tr>`;
}
document.addEventListener("change",async e=>{const s=e.target.closest("[data-gift]");if(!s||!s.value)return;s.disabled=true;const r=await api("/admin/grant",{uid:s.dataset.gift,plan:s.value,months:1});toast(r.ok?"🎁 OK":r.error==="paying"?window.SM_G[5]:"Error");renderAdmin()});
document.addEventListener("click",async e=>{const b=e.target.closest("[data-grant]");if(!b)return;b.disabled=true;const r=await api("/admin/grant",{uid:b.dataset.grant,credits:+b.dataset.n});toast(r.ok?"OK":"Error");renderAdmin()});

window.SMDBG=()=>({ME,PAY_ON,hasTK:!!TK});window.SMDBG.pageArt=pageArt;window.SMDBG.download=download;
accBtnUI();initFirebase();refreshMe();

/* Admin: settings (plan prices, extra story instructions) and monthly statistics */
const AD={ar:{set:"⚙️ الإعدادات",price:"السعر (€)",credits:"قصص",prompt:"تعليمات إضافية لكتابة القصص (اختياري)",promptPh:"مثال: اجعل القصص مضحكة أكثر، واذكر الأصدقاء دائمًا",save:"حفظ",saved:"تم الحفظ ✓",stats:"📊 الإحصائيات",month:"الشهر",stories:"قصص",images:"صور",cost:"تكلفة الذكاء الاصطناعي (تقديرية)",langs:"اللغات",cats:"الأنواع",styles:"أنماط الرسم",none:"لا توجد أرقام بعد – تبدأ مع القصص الجديدة",note:"التكلفة تقديرية: حوالي 0.006 € للنص و0.0006 € لكل صورة جديدة."},
 de:{set:"⚙️ Einstellungen",price:"Preis (€)",credits:"Geschichten",prompt:"Zusätzliche Anweisungen für die Geschichten (optional)",promptPh:"z. B. Geschichten noch lustiger, Freunde immer erwähnen",save:"Speichern",saved:"Gespeichert ✓",stats:"📊 Statistik",month:"Monat",stories:"Geschichten",images:"Bilder",cost:"KI-Kosten (geschätzt)",langs:"Sprachen",cats:"Kategorien",styles:"Malstile",none:"Noch keine Zahlen – sie beginnen mit neuen Geschichten",note:"Kosten geschätzt: ca. 0,006 € pro Text und 0,0006 € pro neues Bild."},
 en:{set:"⚙️ Settings",price:"Price (€)",credits:"stories",prompt:"Extra instructions for writing stories (optional)",promptPh:"e.g. make stories funnier, always mention friends",save:"Save",saved:"Saved ✓",stats:"📊 Statistics",month:"Month",stories:"Stories",images:"Pictures",cost:"AI cost (estimate)",langs:"Languages",cats:"Categories",styles:"Drawing styles",none:"No numbers yet – they start with new stories",note:"Cost is an estimate: about €0.006 per text and €0.0006 per new picture."}};
function renderSettings(){const a=AD[L]||AD.en,P=ME?.plans||SM_CFG.plans||{};const el=$("#admSettings");if(!el)return;
  el.innerHTML=`<b>${a.set}</b><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:8px">${["starter","family","single"].map(k=>`<label class="card" style="display:grid;gap:6px;padding:12px"><b>${esc((t("plans")||{})[k]||k)}</b><span>${a.price}<input type="number" step="0.01" min="0.5" max="100" data-cp="${k}" value="${((P[k]?.amount||0)/100).toFixed(2)}" dir="ltr"></span><span>${a.credits}<input type="number" min="1" max="100" data-cc="${k}" value="${P[k]?.credits||1}" dir="ltr"></span></label>`).join("")}</div><label for="cfgPrompt">${a.prompt}</label><textarea id="cfgPrompt" maxlength="600" rows="3" placeholder="${esc(a.promptPh)}">${esc(SM_CFG.prompt||"")}</textarea><div class="row"><button id="cfgSave">${a.save}</button></div>`;
  $("#cfgSave").onclick=async()=>{const plans={};document.querySelectorAll("[data-cp]").forEach(i=>{const k=i.dataset.cp;plans[k]={amount:Math.round(parseFloat(i.value)*100),credits:+document.querySelector(`[data-cc="${k}"]`).value}});
    const r=await api("/admin/config",{plans,prompt:$("#cfgPrompt").value});if(r.ok){toast(a.saved);SM_CFG={...SM_CFG,prompt:$("#cfgPrompt").value};refreshMe()}else toast(t("e_gen")+(r.plan?" ("+r.plan+")":""))}}
function visitsHTML(ds){if(!ds||!ds.length)return"";const h={ar:["👀 الزوار (آخر 14 يوم)","اليوم","الزوار","من وين إجوا","اللغة"],de:["👀 Besucher (14 Tage)","Tag","Besuche","Woher","Sprache"],en:["👀 Visitors (14 days)","Day","Visits","From","Language"]}[L]||["👀 Visitors (14 days)","Day","Visits","From","Language"];const tot=ds.reduce((a,d)=>a+(d.n||0),0);const top=o=>Object.entries(o||{}).sort((x,y)=>y[1]-x[1]).slice(0,4).map(([k,v])=>`${esc(k)} ${v}`).join(" · ")||"–";
  return `<b style="display:block;margin-top:14px">${h[0]}: ${tot}</b><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:8px"><tr><th>${h[1]}</th><th>${h[2]}</th><th>${h[3]}</th><th>${h[4]}</th></tr>${ds.map(d=>`<tr><td dir="ltr">${d.day}</td><td>${d.n||0}</td><td>${top(d.ref)}</td><td>${top(d.lang)}</td></tr>`).join("")}</table></div>`}
async function renderStats(){const a=AD[L]||AD.en,el=$("#admStats2");if(!el)return;el.innerHTML=`<b>${a.stats}</b> …`;
  const r=await api("/admin/stats");const ms=r.months||[];if(!ms.length){el.innerHTML=`<b>${a.stats}</b><p class="note">${a.none}</p>`;return}
  const top=o=>Object.entries(o||{}).sort((x,y)=>y[1]-x[1]).slice(0,4).map(([k,v])=>`${esc(k)} ${v}`).join(" · ")||"–";
  el.innerHTML=`<b>${a.stats}</b><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:8px"><tr><th>${a.month}</th><th>${a.stories}</th><th>${a.images}</th><th>${a.cost}</th><th>${a.langs}</th><th>${a.cats}</th><th>${a.styles}</th></tr>${ms.map(m=>`<tr><td dir="ltr">${m.month}</td><td>${m.stories||0}</td><td>${m.images||0}</td><td>${money(Math.round((m.stories||0)*0.6+(m.images||0)*0.06))}</td><td>${top(m.lang)}</td><td>${top(m.cat)}</td><td>${top(m.style)}</td></tr>`).join("")}</table></div><p class="note">${a.note}</p>${visitsHTML(r.days)}`}
