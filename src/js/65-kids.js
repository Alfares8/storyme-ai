/* ============ Kids ============ */
let editKid=null,kidG=null;
/* Boy or girl first: the form then shows the options that fit (hair styles, colours, ideas). */
function genderUI(){
  const f=$("#kidForm"),g=kidG;if(!f)return;
  $("#gPick").hidden=!!g;f.querySelector(".kbody").hidden=!g;
  f.classList.toggle("kid-boy",g==="boy");f.classList.toggle("kid-girl",g==="girl");
  if(!g)return;
  $("#kGender").value=g;
  const hs=HAIR_G[g],cur=$("#kHair").value;
  $("#kHair").innerHTML=hs.map(k=>`<option value="${k}">${esc(o("hair",k))}</option>`).join("");
  $("#kHair").value=hs.includes(cur)?cur:hs[0];
  $("#likeIdeas").innerHTML=`<span class="muted">${esc(t("likesIdea"))}</span> `+LIKES_G[g][L].map(w=>`<button type="button" class="chip" data-like="${esc(w)}">${esc(w)}</button>`).join("");
}
function pickGender(g){kidG=g;if(!editKid){$("#kShirt").value=g==="girl"?"coral":"blue";$("#kAnimal").value=g==="girl"?"cat":"dragon";$("#kHair").value=g==="girl"?"long":"short"}genderUI();renderKids();if(!editKid)$("#kName").focus()}
$("#gPick").addEventListener("click",e=>{const b=e.target.closest("[data-g]");if(b)pickGender(b.dataset.g)});
$("#gChange").onclick=()=>{if(editKid)pickGender(kidG==="girl"?"boy":"girl");else{kidG=null;genderUI();renderKids()}};
$("#likeIdeas").addEventListener("click",e=>{const b=e.target.closest("[data-like]");if(!b)return;const i=$("#kLikes"),w=b.dataset.like,v=i.value.trim();if(v.split(/[,،]\s*/).includes(w))return;const n=v?v+(L==="ar"?"، ":", ")+w:w;if(n.length<=120)i.value=n;preview()});
function kidFromForm(){return{name:$("#kName").value.trim(),nameLat:$("#kNameLat").value.trim(),age:+$("#kAge").value,gender:$("#kGender").value,skin:$("#kSkin").value,hairC:$("#kHairC").value,hair:$("#kHair").value,shirt:$("#kShirt").value,animal:$("#kAnimal").value,lang:$("#kLang").value,likes:$("#kLikes").value.trim()}}
function preview(){const nt=$("#kidPreview").nextElementSibling;if(nt)nt.hidden=PAY_ON&&!TK;const k=kidFromForm(),fb=art({scene:"garden",time:"day",seed:"pv",kid:k,animal:$("#kAnimal").value,pose:"happy"});$("#kidPreview").innerHTML=fb;clearTimeout(preview.t);if(PAY_ON&&!TK){$("#kidPreview").innerHTML=kidStat({...k,animal:$("#kAnimal").value},fb)+`<button type="button" class="alt" id="kidPrevLogin">${esc(t("prevLogin"))}</button>`;$("#kidPrevLogin").onclick=()=>openAuth("in");return}preview.t=setTimeout(()=>{$("#kidPreview").innerHTML=avatar(k,fb)},1200)}
function renderKids(){
  preview();
  if(!editKid&&!renderKids.touched)$("#kLang").value=L;
  $("#kidFormT").textContent=t(editKid?"kidEdit":kidG?(kidG==="girl"?"kidNewG":"kidNewB"):"gPickT");$("#kidCancel").hidden=!editKid;
  $("#kidList").innerHTML=cache.kids.map(k=>`<div class="card kid">${avatar(k,art({scene:"garden",time:"day",seed:k.id,kid:k,animal:"none"}))}<div class="grow"><h3>${esc(k.name)}</h3><span class="muted">${k.age} ${t("years")} · ${esc(o("animal",k.animal))}</span></div><button class="alt" data-ek="${k.id}">${t("edit")}</button><button class="ghost" data-dk="${k.id}" aria-label="${t("del")}">✕</button></div>`).join("");
}
$("#kidForm").addEventListener("input",e=>{if(e.target.id==="kLang")renderKids.touched=true;preview()});
$("#kidForm").addEventListener("submit",async e=>{
  e.preventDefault();const k=kidFromForm();if(!k.name)return;
  const obj={...(editKid||{id:uid(),created:Date.now()}),...k};
  await put("kids",obj);editKid=null;kidG=null;$("#kidForm").reset();$("#kAge").value="6";$("#kLang").value=L;renderKids.touched=false;genderUI();toast(t("saved"));
  if(wiz.returnTo){wiz.kid=obj.id;wiz.returnTo=0;location.hash="#create";return}
  renderKids();
});
$("#kidCancel").onclick=()=>{editKid=null;kidG=null;$("#kidForm").reset();genderUI();renderKids()};
