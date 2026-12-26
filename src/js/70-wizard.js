/* ============ Wizard ============ */
const wiz={step:0,kid:null,cat:"adventure",idea:"",extra:"",moral:"kindness",lang:null,len:8,style:"anime",animal:null,prev:null,running:false};
const LENS=[5,8,10];
addEventListener("hashchange",()=>{if(location.hash!=="#create")renderWiz.left=true});
function renderWiz(){
  const P=$("#prog");P.innerHTML=[0,1,2,3,4].map(i=>`<i class="${i<=wiz.step?"on":""}"></i>`).join("");
  const W=$("#wiz");const k=cache.kids.find(x=>x.id===wiz.kid);
  if(wiz.gen&&!wiz.running&&wiz.genShown&&renderWiz.left){wiz.gen=null;wiz.step=0;wiz.prev=null}
  renderWiz.left=false;
  if(wiz.gen){W.innerHTML=wiz.gen;wiz.genShown=!wiz.running;bindGen();return}
  wiz.genShown=false;
  let h="";
  if(wiz.step===0){
    h=`<h3>${t("w1")}</h3>`+(cache.kids.length?`<div class="pick">${cache.kids.map(x=>`<button data-k="${x.id}" class="${x.id===wiz.kid?"on":""}">${avatar(x,art({scene:"garden",time:"day",seed:x.id,kid:x,animal:"none"}))}<span>${esc(x.name)} · ${x.age}</span></button>`).join("")}</div>`:`<p class="muted">${t("noKids")}</p>`)+(wiz.kid&&cache.kids.length>1?`<h4 style="margin:18px 0 6px">${t("withT")}</h4><p class="muted" style="margin:0 0 8px">${t("withP")}</p><div class="chips">${cache.kids.filter(x=>x.id!==wiz.kid).map(x=>`<button data-w="${x.id}" class="${(wiz.with||[]).includes(x.id)?"on":""}" aria-pressed="${(wiz.with||[]).includes(x.id)}">${(wiz.with||[]).includes(x.id)?"✓ ":"+ "}${esc(x.name)} · ${x.age}</button>`).join("")}</div>`:"")+`<div class="row"><button class="alt" id="addKid">${t("newKid")}</button></div>`;
  }else if(wiz.step===1){
    h=`<h3>${t("w2")}</h3><div class="pick">${Object.keys(OPT.cat).map(c=>`<button data-c="${c}" class="${c===wiz.cat?"on":""}">${stat(`cat-${c}`,art({scene:OPT.cat[c][3],time:c==="bedtime"?"night":"day",seed:c,animal:"none"}))}<span>${esc(o("cat",c))}</span></button>`).join("")}</div>`;
  }else if(wiz.step===2){
    h=`<h3>${t("w3")}</h3><label for="wIdea">${t("idea")}</label><textarea id="wIdea" rows="3" maxlength="400" placeholder="${esc(t("ideaPh"))}">${esc(wiz.idea)}</textarea><label for="wExtra">${t("extra")}</label><input id="wExtra" maxlength="200" value="${esc(wiz.extra)}"><label>${t("moral")}</label><div class="chips">${Object.keys(OPT.moral).map(m=>`<button data-m="${m}" class="${m===wiz.moral?"on":""}">${esc(o("moral",m))}</button>`).join("")}</div><label>${t("companion")}</label><div class="chips">${Object.keys(OPT.animal).map(a=>`<button data-a="${a}" class="${a===(wiz.animal||k?.animal)?"on":""}">${esc(o("animal",a))}</button>`).join("")}</div>`;
  }else if(wiz.step===3){
    const lg=wiz.lang||k?.lang||L;
    if(wiz.nameLang!==lg){wiz.storyName=nameFor(k,lg)||spell(k?.name,lg,1);wiz.nameLang=lg}
    h=`<h3>${t("w4")}</h3><label>${t("lang")}</label><div class="chips">${[["ar","العربية"],["de","Deutsch"],["en","English"]].map(([c,n])=>`<button data-l="${c}" class="${c===lg?"on":""}">${n}</button>`).join("")}</div><label for="wName">${t("nameIn")}</label><input id="wName" maxlength="24" dir="${lg==="ar"?"rtl":"ltr"}" value="${esc(wiz.storyName||"")}" placeholder="${esc(lg==="ar"?"آدم":"Adam")}"><p class="note">${t("nameHint")}</p><label>${t("len")}</label><div class="chips">${LENS.map(n=>`<button data-n="${n}" class="${n===wiz.len?"on":""}">${n}</button>`).join("")}</div><label>${t("style")}</label><div class="pick">${Object.keys(OPT.style).map(s=>`<button data-s="${s}" class="${s===wiz.style?"on":""}">${stat(`style-${s}`,art({scene:OPT.cat[wiz.cat][3],time:"day",seed:"st",kid:k,animal:wiz.animal||k?.animal,style:"cartoon"}))}<span>${esc(o("style",s))}</span></button>`).join("")}</div>`;
  }else{
    const lg=wiz.lang||k?.lang||L,an=wiz.animal||k?.animal||"none";
    h=`<h3>${t("w5")}</h3><div class="two"><div>${stat(`cat-${wiz.cat}`,art({scene:OPT.cat[wiz.cat][3],time:wiz.cat==="bedtime"?"night":"sunset",seed:"sum",kid:k,animal:an,style:wiz.style,pose:"happy"}))}</div><dl class="sum card"><dt>${t("hero")}</dt><dd dir="auto">${esc(k?(wiz.storyName||k.name)+" · "+k.age+" "+t("years"):"—")}${(wiz.with||[]).map(id=>cache.kids.find(x=>x.id===id)).filter(Boolean).map(x=>`<br>+ ${esc(x.name)} · ${x.age} ${t("years")}`).join("")}</dd><dt>${t("cat")}</dt><dd>${esc(o("cat",wiz.cat))}</dd>${wiz.idea?`<dt>${t("idea")}</dt><dd dir="auto">${esc(wiz.idea)}</dd>`:""}<dt>${t("moral")}</dt><dd>${esc(o("moral",wiz.moral))}</dd><dt>${t("companion")}</dt><dd>${esc(o("animal",an))}</dd><dt>${t("lang")}</dt><dd>${{ar:"العربية",de:"Deutsch",en:"English"}[lg]||lg}</dd><dt>${t("len")}</dt><dd>${wiz.len}</dd><dt>${t("style")}</dt><dd>${esc(o("style",wiz.style))}</dd>${wiz.prev?`<dt>${t("part")}</dt><dd>${(wiz.prev.part||1)+1}</dd>`:""}</dl></div><p class="note">${PAY_ON?(USER&&ME?(ME.credits>0?t("costN").replace("{n}",ME.credits):t("noCredits")):t("needLogin")):t("cost")}</p>`;
  }
  const last=wiz.step===4;
  // Back button at the top too, so it is visible without scrolling.
  if(wiz.step>0)h=`<button class="ghost backTop" id="wBack2">${document.dir==="rtl"?"→":"←"} ${t("back")}</button>`+h;
  h+=`<div class="nav2"><button class="alt" id="wBack">${t("back")}</button><button id="wNext" ${(wiz.step===0&&!k)?"disabled":""}>${last?t("create"):t("next")}</button></div>`;
  W.innerHTML=h;
}
function saveStep(){if(wiz.step===2){wiz.idea=$("#wIdea").value.trim();wiz.extra=$("#wExtra").value.trim()}if(wiz.step===3&&$("#wName"))wiz.storyName=$("#wName").value.trim()}
$("#wiz").addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b||wiz.gen)return;
  const d=b.dataset;
  if(d.w){const a=wiz.with||[];wiz.with=a.includes(d.w)?a.filter(x=>x!==d.w):a.length<2?[...a,d.w]:a}
  else if(d.k){wiz.kid=d.k;wiz.nameLang=null;wiz.with=(wiz.with||[]).filter(x=>x!==d.k)}else if(d.c)wiz.cat=d.c;else if(d.m){saveStep();wiz.moral=d.m}else if(d.a){saveStep();wiz.animal=d.a}else if(d.l){saveStep();wiz.lang=d.l}else if(d.n)wiz.len=+d.n;else if(d.s)wiz.style=d.s;
  else if(b.id==="addKid"){wiz.returnTo=1;location.hash="#kids";return}
  else if((b.id==="wBack"||b.id==="wBack2")&&wiz.step===0){saveStep();let inSite=false;try{inSite=!!sessionStorage.getItem("sm_nav")}catch(e){}if(inSite)history.back();else location.hash="#home"}
  else if(b.id==="wBack"||b.id==="wBack2"){saveStep();wiz.step=Math.max(0,wiz.step-1);window.scrollTo(0,0)}
  else if(b.id==="wNext"){saveStep();if(wiz.step===3&&!wiz.storyName){$("#wName").focus();toast(t("nameNeed"));return}
    // a name in the wrong letters (Mia in an Arabic story): offer the right spelling once; the parent may keep their own
    if(wiz.step===3){const lg=wiz.lang||cache.kids.find(x=>x.id===wiz.kid)?.lang||L;if((lg==="ar")!==isAr(wiz.storyName)&&wiz.nameKeep!==wiz.storyName){wiz.nameKeep=wiz.storyName;const s=spell(wiz.storyName,lg,1);if(s)wiz.storyName=s;toast(t(s?"nameFix":"nameNeed"));renderWiz();$("#wName").focus();return}}
    if(wiz.step===4){generate();return}wiz.step++;window.scrollTo(0,0)}
  renderWiz();
});
