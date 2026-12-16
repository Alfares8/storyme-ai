/* ============ Kids ============ */
let editKid=null;
function kidFromForm(){return{name:$("#kName").value.trim(),nameLat:$("#kNameLat").value.trim(),age:+$("#kAge").value,gender:$("#kGender").value,skin:$("#kSkin").value,hairC:$("#kHairC").value,hair:$("#kHair").value,shirt:$("#kShirt").value,animal:$("#kAnimal").value,lang:$("#kLang").value,likes:$("#kLikes").value.trim()}}
function preview(){const nt=$("#kidPreview").nextElementSibling;if(nt)nt.hidden=PAY_ON&&!TK;const k=kidFromForm(),fb=art({scene:"garden",time:"day",seed:"pv",kid:k,animal:$("#kAnimal").value,pose:"happy"});$("#kidPreview").innerHTML=fb;clearTimeout(preview.t);if(PAY_ON&&!TK){$("#kidPreview").innerHTML=kidStat({...k,animal:$("#kAnimal").value},fb)+`<button type="button" class="alt" id="kidPrevLogin">${esc(t("prevLogin"))}</button>`;$("#kidPrevLogin").onclick=()=>openAuth("in");return}preview.t=setTimeout(()=>{$("#kidPreview").innerHTML=avatar(k,fb)},1200)}
function renderKids(){
  preview();
  if(!editKid&&!renderKids.touched)$("#kLang").value=L;
  $("#kidFormT").textContent=t(editKid?"kidEdit":"kidNew");$("#kidCancel").hidden=!editKid;
  $("#kidList").innerHTML=cache.kids.map(k=>`<div class="card kid">${avatar(k,art({scene:"garden",time:"day",seed:k.id,kid:k,animal:"none"}))}<div class="grow"><h3>${esc(k.name)}</h3><span class="muted">${k.age} ${t("years")} · ${esc(o("animal",k.animal))}</span></div><button class="alt" data-ek="${k.id}">${t("edit")}</button><button class="ghost" data-dk="${k.id}" aria-label="${t("del")}">✕</button></div>`).join("");
}
$("#kidForm").addEventListener("input",e=>{if(e.target.id==="kLang")renderKids.touched=true;preview()});
$("#kidForm").addEventListener("submit",async e=>{
  e.preventDefault();const k=kidFromForm();if(!k.name)return;
  const obj={...(editKid||{id:uid(),created:Date.now()}),...k};
  await put("kids",obj);editKid=null;$("#kidForm").reset();$("#kAge").value="6";$("#kLang").value=L;renderKids.touched=false;toast(t("saved"));
  if(wiz.returnTo){wiz.kid=obj.id;wiz.returnTo=0;location.hash="#create";return}
  renderKids();
});
$("#kidCancel").onclick=()=>{editKid=null;$("#kidForm").reset();renderKids()};
