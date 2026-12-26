/* ============ Reader ============ */
let RS=null,fs=21;
// Learning stories: the exact letter / number is shown by the page itself (AI pictures cannot write letters correctly).
function focusCard(p,lang){if(!p.focus)return "";return `<span lang="${esc(lang)}" style="position:absolute;top:12px;inset-inline-start:12px;z-index:2;min-width:84px;padding:8px 14px;border-radius:20px;background:#fff;color:#2b2640;box-shadow:0 6px 18px rgba(0,0,0,.25);text-align:center;font:900 ${p.focus.length>3?34:52}px/1.6 Cairo,Nunito,sans-serif;max-width:70%">${esc(p.focus)}${p.focusWord?`<small style="display:block;font-size:16px;font-weight:700;color:#7a6bd6">${esc(p.focusWord)}</small>`:""}</span>`}
function pageArt(s,p,i){if(p.focus)return `<span style="position:relative;display:block">${pageArt0(s,p,i)}${focusCard(p,s.lang)}</span>`;return pageArt0(s,p,i)}
function pageArt0(s,p,i){const fb=art({scene:p.scene,time:p.time,seed:(s.seed||s.id)+i,kid:s.kid,animal:p.animal===false?"none":s.animal,style:"cartoon",pose:p.pose,label:p.text});return s.example?stat(`${s.id}-${i}`,fb,1):p.img?picOf(s,i+1,p.img,sSeed(s)+i+1,fb):fb}
function openReader(s){
  if(!s)return;RS=s;const rtl=s.lang==="ar";
  $("#rBrand").innerHTML=brandLogo(20)+`<small>${SITE_HOST}</small>`;
  $("#rTitle").textContent=s.title;$("#rTitle").dir=rtl?"rtl":"ltr";
  const tl=T[s.lang]||T.en;
  $("#pages").innerHTML=`<div class="pg cover">${cover(s,1)}<div dir="${rtl?"rtl":"ltr"}"><h1>${esc(s.title)}</h1><p class="muted">${esc(s.subtitle||"")}</p><p>${esc(forName(tl.by,s.kid?.name))}</p></div></div>`+s.pages.map((p,i)=>`<div class="pg">${pageArt(s,p,i)}<p class="tx" dir="${rtl?"rtl":"ltr"}">${esc(p.text)}</p></div>`).join("")+`<div class="pg cover"><div>${pageArt(s,s.pages.at(-1),s.pages.length-1)}</div><div dir="${rtl?"rtl":"ltr"}"><h1>${esc(tl.theEnd)}</h1>${s.moral?`<p>${esc(s.moral)}</p>`:""}</div></div>`;
  $("#pages").dir=rtl?"rtl":"ltr";$(".rfoot").style.direction=rtl?"rtl":"ltr";$("#rPrev").textContent=rtl?"›":"‹";$("#rNext").textContent=rtl?"‹":"›";
  $("#reader").hidden=false;document.body.style.overflow="hidden";
  $("#rListen").hidden=!("speechSynthesis" in window)&&!recOf(s);$("#rListen").textContent=t("listen");$("#rMore").setAttribute("aria-label",{ar:"المزيد",de:"Mehr"}[L]||"More");voiceUI();[700,2000].forEach(ms=>setTimeout(()=>{if(!$("#reader").hidden)voiceUI()},ms));setTimeout(()=>pdfLibs().catch(()=>{}),2500);
  const start=s.mark||0;requestAnimationFrame(()=>goPage(start,"instant"));
  $("#pages").focus();
}
function cur(){const p=$("#pages");return Math.round(Math.abs(p.scrollLeft)/p.clientWidth)}
function count(){return $("#pages").children.length}
function goPage(i,behavior){const p=$("#pages");if(!p||!p.children.length||$("#reader").hidden)return;i=Math.max(0,Math.min(count()-1,i||0));const pg=p.children[i];if(!pg)return;pg.scrollIntoView({behavior:behavior||"smooth",block:"nearest",inline:"start"});updNum(i)}
function updNum(i){i=i??cur();const n=count()-2;$("#rNum").textContent=i===0?t("coverL"):i>n?t("theEnd"):`${i} / ${n}`;const pg=$("#pages").children[i];if(pg){prio(pg.querySelector("img[data-src]"));const nx=$("#pages").children[i+1];if(nx)prio(nx.querySelector("img[data-src]"))}}
// Safari (iPad/iPhone), above all with Arabic (right to left), after rotating or A+/A-, can stop between two pages
// (half picture, text cut off): when scrolling has stopped, the page is snapped back into place.
function reSnap(){const p=$("#pages");if(!p||!p.clientWidth||p.closest("[hidden]"))return;const off=Math.abs(p.scrollLeft)%p.clientWidth;if(off>2&&p.clientWidth-off>2)goPage(cur(),"auto")}
$("#pages").addEventListener("scroll",()=>{clearTimeout(updNum.h);updNum.h=setTimeout(()=>{updNum();reSnap()},140)});
addEventListener("resize",()=>{clearTimeout(reSnap.h);reSnap.h=setTimeout(()=>goPage(reSnap.i??cur(),"auto"),200)});
$("#pages").addEventListener("scroll",()=>{reSnap.i=cur()},{passive:true});
$("#rPrev").onclick=()=>goPage(cur()-1);$("#rNext").onclick=()=>goPage(cur()+1);
$("#reader").addEventListener("keydown",e=>{const f=RS&&RS.lang==="ar"?-1:1;if(e.key==="ArrowRight")goPage(cur()+f);if(e.key==="ArrowLeft")goPage(cur()-f);if(e.key==="Escape")closeReader()});
function closeReader(){if(RS&&!RS.example&&!RS.shared){const m=cur();if(m!==RS.mark){RS.mark=m;put("stories",{...RS}).catch(()=>{})}}if(/^#s=/.test(location.hash))try{history.replaceState(null,"","#home")}catch(e){}$("#reader").hidden=true;document.body.style.overflow="";stopReading()}
$("#rClose").onclick=closeReader;
$("#rBig").onclick=()=>{const i=cur();fs=Math.min(32,fs+2);$("#pages").style.setProperty("--fs",fs+"px");goPage(i,"auto")};
$("#rSmall").onclick=()=>{const i=cur();fs=Math.max(15,fs-2);$("#pages").style.setProperty("--fs",fs+"px");goPage(i,"auto")};
$("#rNight").onclick=()=>{const r=$("#reader");r.classList.toggle("night");$("#rNight").classList.toggle("on",r.classList.contains("night"))};
$("#rMore").onclick=()=>{const r=$("#reader");r.classList.toggle("more");$("#rMore").setAttribute("aria-expanded",r.classList.contains("more"))};
$("#rPdf").onclick=()=>{if(RS)download(RS)};
$("#rMark").onclick=async()=>{if(!RS)return;RS.mark=cur();if(!RS.example&&!RS.shared)await put("stories",{...RS});toast(t("marked"))};
// Share: a private link (not listed anywhere, not indexed) to a read-only copy of this story.
$("#rShare").onclick=async()=>{if(!RS)return;
  const give=async url=>{try{if(navigator.share){await navigator.share({title:RS.title,url});return}}catch(e){if(e&&e.name==="AbortError")return}
    try{await navigator.clipboard.writeText(url);toast(t("linkCopied"))}catch(e){ // copying is not allowed here: the link is shown and marked, so that it can be copied by hand
      ask(url,"OK");const r=document.createRange(),g=getSelection();r.selectNodeContents($("#dlgT"));g.removeAllRanges();g.addRange(r)}};
  if(RS.example||RS.shared)return give(location.href);
  if(!USER){openAuth("in");return}
  try{const r=await api("/share",{story:RS});if(!r.id)throw 0;await give(`${location.origin}/${L}/#s=${r.id}`)}catch(e){toast(t("shareFail"))}};
async function openShared(id){try{const r=await fetch(IMG_API+"/share?id="+encodeURIComponent(id));if(!r.ok)throw 0;const s=await r.json();openReader(tidyStory({...s,shared:true}));
  // the address stays the link of the story: reloading or passing it on opens the same story again
  try{history.replaceState(null,"","#s="+id)}catch(e){}toast(t("sharedRO"))}catch(e){toast(t("shareFail"))}}

