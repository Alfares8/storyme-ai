// Names in stories: famous first names stay, siblings and "Annas/Jonas’" are right, nothing is sent with the real name.
// Also: every example page has its recording. Run: node tests/names.js
const fs=require("fs"),s=fs.readFileSync("src/js/75-generate.js","utf8");let bad=0;
const eq=(a,b,m)=>{const ok=a===b;if(!ok)bad++;console.log(ok?"✅":"❌",m,ok?"":"\n   got  "+a+"\n   want "+b)};
const cut=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b));
const mk=(N,N2,kids)=>new Function("NAME","NAMES2","heroesExtra","wiz","SCENES","TIMES",cut("// HERO2/HERO3 first","function prompt(")+cut("const FOREIGN=","/* Step 2: every page")+";return{castFix,heroName,hideNames,fixScript,fixQ,validate}")(N,N2,()=>kids,{idea:"",extra:""},[],[]);
for(const [n,sib,lg,text,want] of [
 ["Anna","Mia","de",'HERO lachte. HEROs Hund bellte. "Hallo Hero!"',"Anna lachte. Annas Hund bellte. „Hallo Anna!“"],
 ["Elsa","Finn","de","HERO und HERO2 rannten. HERO2s Schuh.","Elsa und Finn rannten. Finns Schuh."],
 ["Jonas","Mia","de","Hero kam. HEROs Ball.","Jonas kam. Jonas’ Ball."],
 ["لينا","ميا","ar",'قالت HERO: "مرحبا" وHERO2 معها. هيرو سعيدة',"قالت لينا: «مرحبا» وميا معها. لينا سعيدة"],
 ["Finn","Mia","en","HERO's dog ran to Hero2.","Finn's dog ran to Mia."]]){
 const k={name:n},o=mk(n,[sib],[{name:sib}]),js=o.validate({title:"HERO",pages:[{text}],cast:[]},1);
 o.fixScript(js,lg,k);o.castFix(js);eq(js.pages[0].text.includes(n),false,n+": no real name while the AI works");
 eq(o.fixQ(o.heroName(js.pages[0].text),lg),want,n+" ("+lg+")");eq(o.hideNames(n+" und "+sib+" spielen, "+n+"s Hund",k),"HERO und HERO2 spielen, HEROs Hund",n+": idea of the parent")}
const v=JSON.parse(fs.readFileSync("voices.json")),t=fs.existsSync("voice/times.json")?JSON.parse(fs.readFileSync("voice/times.json")):{};
eq(v.filter(x=>!fs.existsSync("voice/"+x.file+".mp3")||(t[x.file]||[]).length!==x.pieces.length).map(x=>x.file).join(),"","recordings of all "+v.length+" example pages");
process.exit(bad?1:0);
