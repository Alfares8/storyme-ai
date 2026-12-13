/* ============ Storage ============ */
let DB=null,UID=null;
// Firebase (free Spark plan). Paste the web config here to switch accounts on.
const FB_CONFIG={apiKey:"AIzaSyAfFlxX4ufK_QdPGRjmIZMbn3yIohWzSk0",authDomain:"storyme-ai-2746a.firebaseapp.com",projectId:"storyme-ai-2746a",storageBucket:"storyme-ai-2746a.firebasestorage.app",messagingSenderId:"508406796093",appId:"1:508406796093:web:18c482a5183e41ed79bf54"};
// (This web key is public by design; access is protected by the Firestore rules and the allowed domains.)
let FS=null,AUTH=null,USER=null,AUTH_READY=false,ME_READY=false;
const userCol=kind=>FS.collection("users").doc(USER.uid).collection(kind);
const LS={get(k){try{return JSON.parse(localStorage.getItem("sm_"+k)||"[]")}catch(e){return[]}},set(k,v){try{localStorage.setItem("sm_"+k,JSON.stringify(v))}catch(e){}}};
const cache={kids:[],stories:[]};
async function load(kind){
  if(FS&&USER){try{const snap=await userCol(kind).get();cache[kind]=snap.docs.map(d=>({...d.data()}));return cache[kind]}catch(e){toast(t("e_net"))}}
  cache[kind]=LS.get(kind);return cache[kind];
}
async function put(kind,obj){
  const i=cache[kind].findIndex(x=>x.id===obj.id);if(i>=0)cache[kind][i]=obj;else cache[kind].unshift(obj);
  if(FS&&USER){try{await userCol(kind).doc(obj.id).set(obj);return}catch(e){toast(t("e_net"))}return}
  LS.set(kind,cache[kind]);
}
async function remove(kind,id){
  cache[kind]=cache[kind].filter(x=>x.id!==id);
  if(FS&&USER){try{await userCol(kind).doc(id).delete()}catch(e){toast(t("e_net"))}return}
  LS.set(kind,cache[kind]);
}
