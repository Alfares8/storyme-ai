/* ============ Library ============ */
function renderLib(){
  const q=$("#q").value.trim().toLowerCase(),fl=$("#fl").value,so=$("#so").value;
  let list=cache.stories.filter(s=>(!fl||s.lang===fl)&&(!q||(s.title+" "+(s.kid?.name||"")).toLowerCase().includes(q)));
  list.sort(so==="az"?(a,b)=>a.title.localeCompare(b.title):so==="fav"?(a,b)=>(b.fav-a.fav)||(b.created-a.created):(a,b)=>b.created-a.created);
  $("#libEmpty").hidden=cache.stories.length>0;
  if(!cache.stories.length)$("#emptyArt").innerHTML=stat("cat-bedtime",art({scene:"bedroom",time:"night",seed:"empty",animal:"owl",aniX:200}));
  $("#libGrid").innerHTML=list.map(s=>`<div class="card book">${cover(s)}<div><span class="badge">${s.lang.toUpperCase()}</span><span class="badge">${s.pages.length} ${t("pages")}</span><span class="badge">${new Date(s.created).toLocaleDateString(L)}</span>${s.fav?'<span class="badge">★</span>':""}</div><h3 dir="${s.lang==="ar"?"rtl":"ltr"}" lang="${s.lang}">${esc(s.title)}</h3><p class="muted" dir="${s.lang==="ar"?"rtl":"ltr"}" lang="${s.lang}">${esc(s.description||s.subtitle||"")}</p><div class="acts"><button data-read="${s.id}">${t("read")}</button><button class="alt" data-fav="${s.id}" aria-pressed="${!!s.fav}">${s.fav?"★":"☆"} ${t("fav")}</button><button class="alt" data-cont="${s.id}">${t("cont")}</button><button class="alt" data-dl="${s.id}">${t("dl")}</button><button class="alt" data-rd="${s.id}">${t("redraw")}</button><button class="ghost" data-del="${s.id}">${t("del")}</button></div></div>`).join("");
  $("#storeNote").textContent=USER?t("savedCloud"):(FB_CONFIG?t("guestNote"):t("storeLocal"));
}
["#q","#fl","#so"].forEach(s=>$(s).addEventListener("input",renderLib));
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-read],[data-fav],[data-cont],[data-dl],[data-del],[data-rd],[data-ek],[data-dk],[data-cat]");if(!b)return;
  const d=b.dataset;const find=id=>cache.stories.find(x=>x.id===id)||exList().find(x=>x.id===id);
  if(d.cat){wiz.cat=d.cat;wiz.step=cache.kids.length?0:0;wiz.gen=null;return}
  if(d.read)openReader(find(d.read));
  if(d.fav){const s=find(d.fav);await put("stories",{...s,fav:!s.fav});renderLib()}
  if(d.rd){const s=find(d.rd);await put("stories",{...s,seed:uid(),pp:picWords(s)});renderLib();toast(t("redrawn"))}
  if(d.del){if(await ask(t("delQ"),t("del"))){await remove("stories",d.del);renderLib()}}
  if(d.cont){const s=find(d.cont);Object.assign(wiz,{prev:{id:s.id,series:s.series||s.id,part:s.part||1,summary:s.summary||s.description||s.title},kid:s.kidId,cat:s.cat,lang:s.lang,style:s.style,animal:s.animal,moral:s.moralKey||(OPT.moral[s.moral]?s.moral:"kindness"),with:(s.kids2||[]).map(x=>x.id).filter(id=>cache.kids.find(k=>k.id===id)),idea:"",extra:"",step:2,gen:null});if(!cache.kids.find(x=>x.id===s.kidId)){const k={id:s.kidId||uid(),created:Date.now(),...s.kid,animal:s.animal,lang:s.lang,likes:""};await put("kids",k);wiz.kid=k.id}location.hash="#create"}
  if(d.dl)download(find(d.dl));
  if(d.ek){editKid=cache.kids.find(x=>x.id===d.ek);const k=editKid;$("#kName").value=k.name;$("#kAge").value=k.age;$("#kNameLat").value=k.nameLat||"";$("#kGender").value=k.gender||"boy";$("#kSkin").value=k.skin;$("#kHairC").value=k.hairC;kidG=k.gender==="girl"?"girl":"boy";genderUI();$("#kHair").value=k.hair==="scarf"?"long":k.hair;$("#kShirt").value=k.shirt;$("#kAnimal").value=k.animal;$("#kLang").value=k.lang||"ar";$("#kLikes").value=k.likes||"";renderKids();$("#kName").focus()}
  if(d.dk){if(await ask(t("delK"),t("del"))){await remove("kids",d.dk);if(wiz.kid===d.dk)wiz.kid=null;renderKids()}}
});
$("#festBtn").addEventListener("click",()=>{wiz.cat="holidays";wiz.idea=$("#festBtn").dataset.idea||"";wiz.gen=null;wiz.step=0});
document.addEventListener("click",e=>{const a=e.target.closest("a[data-cat]");if(a){wiz.cat=a.dataset.cat;wiz.gen=null}},true);
