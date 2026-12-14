/* ============ Reader ============ */
let RS=null,fs=21;
// Learning stories: the exact letter / number is shown by the page itself (AI pictures cannot write letters correctly).
function focusCard(p,lang){if(!p.focus)return "";return `<span lang="${esc(lang)}" style="position:absolute;top:12px;inset-inline-start:12px;z-index:2;min-width:84px;padding:8px 14px;border-radius:20px;background:#fff;color:#2b2640;box-shadow:0 6px 18px rgba(0,0,0,.25);text-align:center;font:900 52px/1.6 Cairo,Nunito,sans-serif">${esc(p.focus)}${p.focusWord?`<small style="display:block;font-size:16px;font-weight:700;color:#7a6bd6">${esc(p.focusWord)}</small>`:""}</span>`}
function pageArt(s,p,i){if(p.focus)return `<span style="position:relative;display:block">${pageArt0(s,p,i)}${focusCard(p,s.lang)}</span>`;return pageArt0(s,p,i)}
function pageArt0(s,p,i){const fb=art({scene:p.scene,time:p.time,seed:(s.seed||s.id)+i,kid:s.kid,animal:p.animal===false?"none":s.animal,style:"cartoon",pose:p.pose,label:p.text});return s.example?stat(`${s.id}-${i}`,fb):p.img?aimg(picPrompt(s,p.img),sSeed(s)+i+1,fb,0,0,s.tk):fb}
function openReader(s){
  if(!s)return;RS=s;const rtl=s.lang==="ar";
  $("#rTitle").textContent=s.title;$("#rTitle").dir=rtl?"rtl":"ltr";
  const tl=T[s.lang]||T.en;
  $("#pages").innerHTML=`<div class="pg cover">${cover(s,1)}<div dir="${rtl?"rtl":"ltr"}"><h1>${esc(s.title)}</h1><p class="muted">${esc(s.subtitle||"")}</p><p>${esc(tl.by)} ${esc(s.kid?.name||"")}</p></div></div>`+s.pages.map((p,i)=>`<div class="pg">${pageArt(s,p,i)}<p class="tx" dir="${rtl?"rtl":"ltr"}">${esc(p.text)}</p></div>`).join("")+`<div class="pg cover"><div>${pageArt(s,s.pages.at(-1),s.pages.length-1)}</div><div dir="${rtl?"rtl":"ltr"}"><h1>${esc(tl.theEnd)}</h1>${s.moral?`<p>${esc(s.moral)}</p>`:""}</div></div>`;
  $("#pages").dir="ltr";
  $("#reader").hidden=false;document.body.style.overflow="hidden";
  $("#rListen").hidden=!("speechSynthesis" in window);$("#rListen").textContent=t("listen");
  const start=s.mark||0;requestAnimationFrame(()=>goPage(start,"instant"));
  $("#pages").focus();
}
function cur(){const p=$("#pages");return Math.round(p.scrollLeft/p.clientWidth)}
function count(){return $("#pages").children.length}
function goPage(i,behavior){const p=$("#pages");i=Math.max(0,Math.min(count()-1,i));p.children[i].scrollIntoView({behavior:behavior||"smooth",block:"nearest",inline:"start"});updNum(i)}
function updNum(i){i=i??cur();const n=count()-2;$("#rNum").textContent=i===0?t("coverL"):i>n?t("theEnd"):`${i} / ${n}`;const pg=$("#pages").children[i];if(pg){prio(pg.querySelector("img[data-src]"));const nx=$("#pages").children[i+1];if(nx)prio(nx.querySelector("img[data-src]"))}}
$("#pages").addEventListener("scroll",()=>{clearTimeout(updNum.h);updNum.h=setTimeout(()=>updNum(),80)});
$("#rPrev").onclick=()=>goPage(cur()-1);$("#rNext").onclick=()=>goPage(cur()+1);
$("#reader").addEventListener("keydown",e=>{if(e.key==="ArrowRight")goPage(cur()+1);if(e.key==="ArrowLeft")goPage(cur()-1);if(e.key==="Escape")closeReader()});
function closeReader(){$("#reader").hidden=true;document.body.style.overflow="";try{speechSynthesis.cancel()}catch(e){}reading=false}
$("#rClose").onclick=closeReader;
$("#rBig").onclick=()=>{fs=Math.min(32,fs+2);$("#pages").style.setProperty("--fs",fs+"px")};
$("#rSmall").onclick=()=>{fs=Math.max(15,fs-2);$("#pages").style.setProperty("--fs",fs+"px")};
$("#rNight").onclick=()=>{const r=$("#reader");r.classList.toggle("night");$("#rNight").classList.toggle("on",r.classList.contains("night"))};
$("#rMark").onclick=async()=>{if(!RS)return;RS.mark=cur();if(!RS.example)await put("stories",{...RS});toast(t("marked"))};
let reading=false;
$("#rListen").onclick=()=>{
  if(!RS)return;const S=window.speechSynthesis;
  if(reading){S.cancel();reading=false;$("#rListen").textContent=t("listen");return}
  reading=true;$("#rListen").textContent=t("stop");
  const code={ar:"ar",de:"de-DE",en:"en-US"}[RS.lang]||"en-US";
  const voice=S.getVoices().find(v=>v.lang.toLowerCase().startsWith(RS.lang));
  const sayFrom=i=>{if(!reading||i>=RS.pages.length){reading=false;$("#rListen").textContent=t("listen");return}
    goPage(i+1);const u=new SpeechSynthesisUtterance(RS.pages[i].text);u.lang=code;if(voice)u.voice=voice;u.rate=.9;u.onend=()=>sayFrom(i+1);u.onerror=()=>{reading=false;$("#rListen").textContent=t("listen")};S.speak(u)};
  S.cancel();sayFrom(Math.max(0,cur()-1));
};
