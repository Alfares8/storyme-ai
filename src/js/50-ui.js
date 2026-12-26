/* ============ UI helpers ============ */
function toast(m){const e=$("#toast");e.textContent=m;e.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>e.hidden=true,3500)}
/* Logo, name and address of the site: on top of every story page, on the screen and in the PDF. */
const SITE_HOST="storyme.alfares-apps.de";
const brandLogo=px=>$(".logo svg").outerHTML.replace(/width="\d+" height="\d+"/,`width="${px}" height="${px}" style="display:block"`)+'<span>Story<span style="color:#8B78E6">Me</span> AI</span>';
function ask(msg,okText){return new Promise(res=>{$("#dlgT").textContent=msg;$("#dlgOk").textContent=okText;$("#dlg").hidden=false;$("#dlgOk").onclick=()=>{$("#dlg").hidden=true;res(true)};$("#dlgNo").onclick=()=>{$("#dlg").hidden=true;res(false)};$("#dlgOk").focus()})}
function fill(sel,group,val){const el=$(sel);el.innerHTML=Object.keys(OPT[group]).map(k=>`<option value="${k}">${esc(o(group,k))}</option>`).join("");if(val)el.value=val}

function applyLang(){
  document.documentElement.lang=L;document.documentElement.dir=L==="ar"?"rtl":"ltr";
  document.querySelectorAll("[data-i]").forEach(e=>{const v=t(e.dataset.i);if(typeof v==="string")e.textContent=v});
  document.querySelectorAll("[data-ip]").forEach(e=>e.placeholder=t(e.dataset.ip));document.querySelectorAll("[data-ia]").forEach(e=>e.setAttribute("aria-label",t(e.dataset.ia)));
  $("#lang").value=L;
  $("#feats").innerHTML=t("feats").map(f=>`<div>${esc(f)}</div>`).join("");
  $("#faq").innerHTML=t("faq").map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("");
  $("#homeCats").innerHTML=["holidays","adventure","animals","fantasy","bedtime","space","friendship","sea"].map((k,i)=>`<a class="btn cat" href="#create" data-cat="${k}">${stat(`cat-${k}`,art({scene:OPT.cat[k][3],time:k==="bedtime"?"night":"day",seed:k,animal:"none"}))}<span>${esc(o("cat",k))}</span></a>`).join("");
  const keep={gender:$("#kGender").value,skin:$("#kSkin").value,hairC:$("#kHairC").value,hair:$("#kHair").value,shirt:$("#kShirt").value,animal:$("#kAnimal").value,age:$("#kAge").value};
  $("#kAge").innerHTML=[3,4,5,6,7,8,9,10].map(a=>`<option>${a}</option>`).join("");
  fill("#kGender","gender",keep.gender||"boy");fill("#kSkin","skin",keep.skin||"s2");fill("#kHairC","hairC",keep.hairC||"brown");fill("#kHair","hair",keep.hair||"short");fill("#kShirt","shirt",keep.shirt||"purple");fill("#kAnimal","animal",keep.animal||"dragon");
  if(keep.age)$("#kAge").value=keep.age;else $("#kAge").value="6";
  if(typeof genderUI==="function")genderUI();
  render();
}
