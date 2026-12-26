/* ============ AI pictures (free, Pollinations) ============ */
const S3D="Cute 3D cartoon children's book illustration, soft 3D animated movie style, big round expressive eyes, small cute proportions, smooth soft shading, warm magical golden light, glowing fireflies and little butterflies, rich vibrant colors, highly detailed background, professional picture book quality";
const STYLEP={anime:S3D,cartoon:S3D,
  water:"Soft watercolor children's book illustration, gentle transparent washes of color, visible watercolor paper texture, delicate fine ink outlines, dreamy soft light, cute characters with big round eyes, professional picture book quality",
  pastel:"Soft pastel crayon children's book illustration, chalky pastel texture, gentle muted warm colors, cozy and calm, cute characters with big round eyes, rounded simple shapes, professional picture book quality",
  hand:"Hand-drawn colored pencil children's book illustration, visible pencil strokes and sketchy lines, warm cheerful colors on cream paper, cute characters with big round eyes, professional picture book quality"};
const styleP=s=>STYLEP[s&&s.style]||S3D;
// Settings from the admin page (filled in by 95-payments.js); declared early because the price box uses it at start.
let SM_CFG={};
const IMG_API="https://storyme-img.storyme-ai.workers.dev";let FAST=true;
/* Anonymous visit count: one per tab session, no cookie, no IP stored; skipped for robots and tests. */
try{if(!navigator.webdriver&&!sessionStorage.getItem("smv")){sessionStorage.setItem("smv","1");const q=new URLSearchParams(location.search);let r=q.get("utm_source")||q.get("ref")||"";if(!r&&document.referrer){try{const h=new URL(document.referrer).hostname.replace(/^www\./,"");if(h&&h!==location.hostname)r=h}catch(e){}}setTimeout(()=>fetch(IMG_API+"/hit",{method:"POST",keepalive:true,headers:{"Content-Type":"text/plain"},body:JSON.stringify({r:r||"direkt",l:document.documentElement.lang})}).catch(()=>{}),1500)}}catch(e){}
/* Payments: PAY_ON is true once the worker has its secrets. ME = {credits,plan,admin,ticket,pay}. TK = picture ticket. */
let PAY_ON=(()=>{try{return localStorage.getItem("sm_pay")!=="0"}catch(e){return true}})(),ME=null,TK=null;
const SKIN={s1:"fair",s2:"light",s3:"light brown",s4:"tan brown",s5:"dark brown"},HAIR={short:"short",curly:"short curly",long:"long",pony:"long ponytail",braids:"long hair in two braided pigtails",spiky:"short spiky"},ANI={dragon:"a small friendly baby blue dragon with little wings",cat:"a cute fluffy orange cat",dog:"a cute brown puppy",rabbit:"a cute white bunny",owl:"a cute brown owl",fox:"a cute orange fox",bear:"a cute brown bear cub",turtle:"a cute green sea turtle",camel:"a cute baby camel",none:""};
function heroDesc(k){if(!k)return"a cheerful child";const girl=k.gender==="girl",sh=OPT.shirt[k.shirt]?OPT.shirt[k.shirt][0].toLowerCase():"purple",hc=OPT.hairC[k.hairC]?OPT.hairC[k.hairC][0].toLowerCase():"brown";
  const base=`a ${k.age||6}-year-old ${girl?"girl":"boy"} with ${SKIN[k.skin]||"light"} skin`;
  const hair=`${HAIR[k.hair==="scarf"?"long":k.hair]||"short"} ${hc} hair`;
  return girl?`${base}, ${hair} with a small pink butterfly clip, wearing a ${sh} t-shirt, denim overalls and white sneakers`:`${base}, ${hair}, wearing a ${sh} t-shirt, blue denim shorts, brown boots and a small brown backpack`}
const aiURL=(p,seed,tk)=>`${IMG_API}/?s=${seed}&p=${encodeURIComponent(p)}`+(tk&&tk!=="shared"?`&t=${tk}`:"");
// The words of a picture are its address in the store: if they change, the picture is painted again (or is gone for a
// parent whose story ticket is over). So a new story keeps its words (story.pp); "alt" is a second address to look at.
const PSAFE=", safe for children, no text, no letters";
function aimg(prompt,seed,fallback,w,h,tk,alt){tk=tk||TK;if(PAY_ON&&!tk)return fallback;const u=p=>esc(aiURL(p+PSAFE,seed,tk));return `<span class="ai wait">${fallback}<img alt="" data-src="${u(prompt)}"${alt&&alt!==prompt?` data-alt="${u(alt)}"`:""}></span>`}
const deco=(p,seed,fb)=>fb;
// Small cards get a 400 px (img/s/) or 560 px (img/m/) copy when that is enough for the screen; big pictures (reader, hero) keep 768 px.
const stat=(name,fb,big)=>`<span class="ai wait">${fb}<img alt="" src="/img/${name}.webp"${big?"":` srcset="/img/s/${name}.webp 400w, /img/m/${name}.webp 560w, /img/${name}.webp 768w" sizes="(max-width:700px) 46vw, 300px"`} loading="lazy" decoding="async" width="768" height="768" onload="this.classList.add('ok');this.parentNode.classList.remove('wait')" onerror="this.parentNode.classList.remove('wait')"></span>`;
const Q=[];let active=0;
/* When the free daily picture allowance is used up, keep the drawings and try again later (every 10 min). */
function outUntil(){try{return +sessionStorage.getItem("sm_out")||0}catch(e){return 0}}
function setOut(){try{sessionStorage.setItem("sm_out",Date.now()+600000)}catch(e){}}
function prio(img){if(!img||img.classList.contains("ok")||img.dataset.st)return;const i=Q.indexOf(img);if(i>0){Q.splice(i,1);Q.unshift(img)}}
function pump(){
  document.querySelectorAll("img[data-src]:not([data-q])").forEach(i=>{i.dataset.q=1;Q.push(i)});
  for(let k=Q.length-1;k>=0;k--)if(!Q[k].isConnected)Q.splice(k,1);
  if(outUntil()>Date.now()){Q.forEach(i=>i.parentNode&&i.parentNode.classList.remove("wait"));note();clearTimeout(pump.w);pump.w=setTimeout(pump,outUntil()-Date.now()+500);return}
  if(active>=5||!Q.length){note();return}
  const i=Q.shift();active++;i.dataset.st=1;note();
  const done=ok=>{active--;if(i.parentNode)i.parentNode.classList.remove("wait");if(ok)i.classList.add("ok");pump()};
  const again=ms=>{active--;delete i.dataset.st;i.removeAttribute("src");setTimeout(()=>{if(i.isConnected){Q.unshift(i);pump()}},ms);pump()};
  i.onload=()=>done(1);
  i.onerror=()=>why(i,done,again);
  i.src=i.dataset.src;
  pump();
}
/* Why did a picture not come? Only "today's allowance is used up" stops all pictures for a while. Everything else is about
   this one picture: a second address is tried, a busy server is asked again, and if nothing helps the drawing stays. */
async function why(i,done,again){
  let st=0,msg="";try{const r=await fetch(i.dataset.src);st=r.status;if(st!==200)msg=(await r.text()).slice(0,200)}catch(e){}
  const n=i.dataset.n=(+i.dataset.n||0)+1,where=(i.dataset.src.includes("&t=")?"ticket ":"no-ticket ")+(i.closest("#pages")?"reader":"page")+" "+st;
  if(st===429&&/^limit|4006|daily free/i.test(msg)){setOut();report("pic",where+" limit");again(0);return}
  if(st===402&&i.dataset.alt){i.dataset.src=i.dataset.alt;delete i.dataset.alt;again(0);return}
  if((st===200||st===0||st===429||st>=500)&&n<4){again(st===200?0:2500*n);return}
  report("pic",where);done(0);
}
function note(){const n=$("#picNote");if(!n)return;n.textContent=outUntil()>Date.now()&&document.querySelector("#pages img[data-src]:not(.ok)")?t("picOut"):""}
new MutationObserver(()=>{clearTimeout(pump.t);pump.t=setTimeout(pump,50)}).observe(document.body,{childList:true,subtree:true});
