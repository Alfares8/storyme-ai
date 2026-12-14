// Fake Firebase (auth + firestore) for the automatic tests. Loaded instead of the real SDK.
(()=>{const users={},data={};let cur=null,cbs=[];const err=c=>{const e=new Error(c);e.code=c;return e};
const mkUser=(email,prov)=>({uid:'u_'+email,email,getIdToken:async()=>'tok_'+email,emailVerified:prov!=='password',providerData:[{providerId:prov}],
 sendEmailVerification:async()=>{window.__sent.push('verify:'+email)},reload:async()=>{},
 delete:async()=>{delete users[email];cur=null;cbs.forEach(f=>f(null))}});
const fire=()=>cbs.forEach(f=>f(cur));
const auth={languageCode:'',currentUser:null,getRedirectResult:async()=>null,
 onAuthStateChanged(f){cbs.push(f);setTimeout(()=>f(cur),10);return()=>{}},
 async createUserWithEmailAndPassword(e,p){if(users[e])throw err('auth/email-already-in-use');if((p||'').length<8)throw err('auth/password-does-not-meet-requirements');users[e]={p};cur=mkUser(e,'password');auth.currentUser=cur;fire();return{user:cur}},
 async signInWithEmailAndPassword(e,p){if(!users[e]||users[e].p!==p)throw err('auth/invalid-credential');cur=mkUser(e,'password');cur.emailVerified=true;auth.currentUser=cur;fire();return{user:cur}},
 async sendPasswordResetEmail(e){window.__sent.push('reset:'+e+':'+auth.languageCode)},
 async signInWithPopup(){cur=mkUser('admin@test.de','google.com');auth.currentUser=cur;fire();return{user:cur}},
 async signInWithRedirect(){return auth.signInWithPopup()},
 async signOut(){cur=null;auth.currentUser=null;fire()}};
const chain=(list)=>{const q={where:()=>q,orderBy:()=>q,limit:()=>q,get:async()=>({docs:list()})};return q};
const col=(path)=>({doc:id=>({path:path+'/'+id,set:async o=>{data[path+'/'+id]=JSON.parse(JSON.stringify(o))},delete:async()=>{delete data[path+'/'+id]},get:async()=>({exists:!!data[path+'/'+id],data:()=>data[path+'/'+id]})}),
 ...chain(()=>Object.keys(data).filter(k=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1).map(k=>({id:k.split('/').pop(),data:()=>data[k],ref:{delete:async()=>{delete data[k]}}})))});
const fs={collection:c=>{
  if(c==='users')return{doc:u=>({collection:k=>col('users/'+u+'/'+k)}),...chain(()=>Object.entries(window.__acc||{}).map(([id,a])=>({id,data:()=>a})))};
  if(c==='logs')return chain(()=>(window.__logs||[]).map((o,i)=>({id:'l'+i,data:()=>o})));
  return col(c)}};
window.__sent=[];window.__data=data;window.__acc={};window.__logs=[];
window.firebase={apps:[],initializeApp(){window.firebase.apps.push(1)},auth:Object.assign(()=>auth,{GoogleAuthProvider:function(){}}),firestore:()=>fs};
})();
