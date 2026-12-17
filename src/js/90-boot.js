/* ============ Boot ============ */
try{const s=localStorage.getItem("sm_lang");if(window.SM_PAGE_LANG)L=SM_PAGE_LANG;else if(s&&T[s])L=s;else{const n=(navigator.language||"ar").slice(0,2);L=T[n]?n:"ar"}}catch(e){}
$("#lang").addEventListener("change",e=>{L=e.target.value;try{localStorage.setItem("sm_lang",L)}catch(_){}if(window.SM_PAGE_LANG){location.href="/"+L+"/"+location.hash;return}applyLang()});
addEventListener("hashchange",()=>{try{sessionStorage.setItem("sm_nav","1")}catch(e){}route()});
applyLang();route();
Promise.all([load("kids"),load("stories")]).then(render);
