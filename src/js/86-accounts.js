/* ============ Accounts (Firebase Auth) ============ */
let authMode="in";
const ERR={"auth/invalid-credential":"e_wrong","auth/wrong-password":"e_wrong","auth/user-not-found":"e_wrong","auth/invalid-login-credentials":"e_wrong","auth/email-already-in-use":"e_inuse","auth/weak-password":"e_weak","auth/invalid-email":"e_mail","auth/missing-email":"e_mail","auth/too-many-requests":"e_many","auth/requires-recent-login":"e_recent","auth/network-request-failed":"e_net"};
const errMsg=e=>t(ERR[e&&e.code]||"e_gen");
function authMsg(text,cls){const m=$("#authMsg");m.textContent=text||"";m.className=cls||""}
function openAuth(mode){authMode=mode||"in";$("#auth").hidden=false;authUI();setTimeout(()=>$("#aEmail").focus(),50)}
function authUI(){
  const reset=authMode==="reset";
  $("#authT").textContent=t(reset?"resetT":authMode==="up"?"signUp":"signIn");
  document.querySelectorAll("#authTabs button").forEach(b=>b.classList.toggle("on",b.dataset.m===authMode));
  $("#authTabs").hidden=reset;$("#authGoogle").hidden=reset;document.querySelector("#auth .or").hidden=reset;
  $("#pwWrap").hidden=reset;$("#pwHint").hidden=authMode!=="up";$("#authForgot").hidden=authMode!=="in";
  $("#aPw").autocomplete=authMode==="up"?"new-password":"current-password";
  $("#authGo").textContent=t(reset?"resetGo":authMode==="up"?"signUp":"signIn");authMsg("");
  let bk=$("#authBackIn");if(!bk){bk=document.createElement("button");bk.type="button";bk.id="authBackIn";bk.className="ghost";bk.style.cssText="margin-top:6px;width:100%";bk.onclick=()=>{authMode="in";authUI()};$("#authGo").after(bk)}
  bk.textContent=t("backIn");bk.hidden=!reset;
}
$("#authTabs").addEventListener("click",e=>{const b=e.target.closest("button");if(b){authMode=b.dataset.m;authUI()}});
$("#authForgot").onclick=()=>{authMode="reset";authUI()};
$("#authClose").onclick=()=>{$("#auth").hidden=true};
$("#auth").addEventListener("keydown",e=>{if(e.key==="Escape")$("#auth").hidden=true});
$("#authForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!AUTH)return;
  const em=$("#aEmail").value.trim(),pw=$("#aPw").value;
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))return authMsg(t("e_mail"),"bad");
  $("#authGo").disabled=true;
  try{
    AUTH.languageCode=L;
    if(authMode==="reset"){try{await AUTH.sendPasswordResetEmail(em)}catch(err){if(!["auth/user-not-found"].includes(err.code))throw err}authMsg(t("resetSent"),"ok");return}
    if(authMode==="up"){
      if(pw.length<8||!/[0-9]/.test(pw)||!/[^0-9]/.test(pw))return authMsg(t("pwHint"),"bad");
      const c=await AUTH.createUserWithEmailAndPassword(em,pw);try{await c.user.sendEmailVerification()}catch(_){}
      $("#auth").hidden=true;toast(t("verifySent"));return}
    if(!pw)return authMsg(t("e_wrong"),"bad");
    await AUTH.signInWithEmailAndPassword(em,pw);$("#auth").hidden=true;toast(t("welcome"));
  }catch(err){authMsg(errMsg(err),"bad")}finally{$("#authGo").disabled=false;$("#aPw").value=""}
});
$("#authGoogle").onclick=async()=>{if(!AUTH)return;try{AUTH.languageCode=L;await AUTH.signInWithPopup(new firebase.auth.GoogleAuthProvider());$("#auth").hidden=true;toast(t("welcome"))}catch(err){if(err&&["auth/popup-blocked","auth/operation-not-supported-in-this-environment","auth/web-storage-unsupported"].includes(err.code)){try{await AUTH.signInWithRedirect(new firebase.auth.GoogleAuthProvider());return}catch(e2){err=e2}}if(err&&err.code!=="auth/popup-closed-by-user"&&err.code!=="auth/cancelled-popup-request")authMsg(errMsg(err)+" ("+(err.code||"")+")","bad")}};
$("#accBtn").onclick=()=>{if(USER)location.hash="#account";else openAuth("in")};
$("#accOut").onclick=async()=>{await AUTH.signOut();toast(t("signedOut"));location.hash="#home"};
$("#accPw").onclick=async()=>{try{AUTH.languageCode=L;await AUTH.sendPasswordResetEmail(USER.email);toast(t("resetSent"))}catch(err){toast(errMsg(err))}};
$("#accResend").onclick=async()=>{try{AUTH.languageCode=L;await USER.sendEmailVerification();toast(t("verifySent"))}catch(err){toast(errMsg(err))}};
// GDPR: the parent can take all data with them as one file.
$("#accExport").onclick=()=>{
  const data={exported:new Date().toISOString(),site:"storyme.alfares-apps.de",account:{email:USER?USER.email:null,plan:ME?ME.plan||null:null,credits:ME?ME.credits:null},children:cache.kids||[],stories:(cache.stories||[]).map(({tk,...s})=>s)};
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));a.download="storyme-data.json";document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)};
$("#accDel").onclick=async()=>{
  if(!USER||!(await ask(t("delAccQ"),t("delAcc"))))return;
  try{
    for(const kind of ["kids","stories"]){const snap=await userCol(kind).get();for(const d of snap.docs)await d.ref.delete()}
    if(PAY_ON){const r=await api("/forget",{});if(!r.ok)throw new Error(t("e_gen"));await AUTH.signOut()}else await USER.delete();cache.kids=[];cache.stories=[];toast(t("deleted"));location.hash="#home";
  }catch(err){toast(errMsg(err))}
};
function renderAccount(){if(!USER){if(AUTH_READY)location.hash="#home";return}$("#accEmail").textContent=USER.email||"";$("#accVerify").hidden=!!USER.emailVerified||!USER.providerData.some(p=>p.providerId==="password");$("#accPw").hidden=!USER.providerData.some(p=>p.providerId==="password");
  $("#accPlan").hidden=!(PAY_ON&&ME);if(ME){$("#accPlanN").textContent=t("plans")[ME.plan]||ME.plan;$("#accCred").textContent=(ME.bonusPending?t("verifyBonus")+" · ":"")+ME.credits+(ME.bonus>0?` (${ME.bonus} ${t("bonusL")} ${new Date(ME.bonusUntil).toLocaleDateString(L)})`:"");$("#accPortal").hidden=!(ME.pay&&ME.plan!=="free"&&ME.stripe);if(ME.gift&&ME.giftUntil)$("#accPlanN").textContent+=` 🎁 (${new Date(ME.giftUntil).toLocaleDateString(L)})`;$("#accAdmin").hidden=!ME.admin}}
// Offer banner for new visitors: shown until someone is signed in (and only once payments are on).
function promoUI(){const b=$("#promoBar");if(!b)return;b.hidden=!PAY_ON||Date.now()>Date.parse("2027-01-17T23:59:00+01:00");const c=$("#promoCode");if(c&&!c.onclick)c.onclick=async()=>{try{await navigator.clipboard.writeText("STORY20")}catch(e){}toast(t("promoCopied"))}}
const wasIn=()=>{try{return localStorage.getItem("sm_in")==="1"}catch(e){return false}}; // signed in last time: no offer bar that jumps away again
function visOfferUI(){promoUI();const v=$("#visOffer");if(!v)return;v.hidden=!PAY_ON||!!USER||(!AUTH_READY&&wasIn());const b=$("#visOfferBtn");if(b&&!b.onclick)b.onclick=()=>openAuth("up")}
function accBtnUI(){visOfferUI();const b=$("#accBtn");if(!FB_CONFIG){b.hidden=true;return}b.hidden=false;b.textContent=USER?t("acctT"):t("signIn")}
async function mergeGuestData(){
  // move stories made as a guest into the new account, then clear this browser
  for(const kind of ["kids","stories"]){const local=LS.get(kind);if(!local.length)continue;for(const o of local){try{await userCol(kind).doc(o.id).set(o)}catch(e){}}LS.set(kind,[])}
}
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=no;document.head.append(s)})}
async function initFirebase(){
  if(!FB_CONFIG)return;
  const v="10.12.2",b=`https://www.gstatic.com/firebasejs/${v}/`;
  try{await loadScript(b+"firebase-app-compat.js");await Promise.all([loadScript(b+"firebase-auth-compat.js"),loadScript(b+"firebase-firestore-compat.js")])}catch(e){return}
  firebase.initializeApp(FB_CONFIG);AUTH=firebase.auth();FS=firebase.firestore();
  AUTH.getRedirectResult().catch(err=>{try{$("#auth").hidden=false;authMsg(errMsg(err)+" ("+(err.code||"")+")","bad")}catch(_){}});
  AUTH.onAuthStateChanged(async u=>{USER=u;AUTH_READY=true;try{localStorage.setItem("sm_in",u?"1":"0")}catch(e){}accBtnUI();if(u){await mergeGuestData()}else{ME=null;TK=null}await load("kids");await load("stories");render();refreshMe()});
}
