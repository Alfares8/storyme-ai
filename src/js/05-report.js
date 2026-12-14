/* ============ Error reports (shown to the owner on the admin page) ============ */
// No names, no story text: only what broke, where, and on which browser.
let REP_N=0;
function report(kind,msg){
  if(REP_N>=5||location.hostname==="127.0.0.1"||location.hostname==="localhost")return;REP_N++;
  try{fetch("https://storyme-img.storyme-ai.workers.dev/log",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json"},
    body:JSON.stringify({k:String(kind).slice(0,20),m:String(msg||"").slice(0,300),p:location.pathname+location.hash.split("?")[0],ua:navigator.userAgent.slice(0,160),app:matchMedia("(display-mode: standalone)").matches})}).catch(()=>{})}catch(e){}
}
addEventListener("error",e=>{if(e.message)report("js",e.message+" @"+(e.filename||"").split("/").pop()+":"+e.lineno)});
addEventListener("unhandledrejection",e=>report("promise",e.reason&&(e.reason.message||e.reason.code)||String(e.reason)));
