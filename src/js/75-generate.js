/* ============ Generation ============ */
let NAME="",NAMES2=[];
// The whole alphabet is always taught: the letters are shared out over the pages (in order), so none is left out.
const ALPHA={ar:"أ ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي",de:"A B C D E F G H I J K L M N O P Q R S T U V W X Y Z",en:"A B C D E F G H I J K L M N O P Q R S T U V W X Y Z"};
function letterGroups(lg,n){const a=(ALPHA[lg]||ALPHA.en).split(" "),g=[];let k=0;for(let i=0;i<n;i++){const c=Math.ceil((a.length-k)/(n-i));g.push(a.slice(k,k+c));k+=c}return g}
/* Learning letters and numbers: the site chooses the word for every letter and names the letters itself at the end of the page
   ("A wie Apfel, B wie Ball"); the AI only tells the story with these words (left to itself it wrote "شجرة (ج)").
   Several words per letter, so that not every story is the same. */
const LETTER_WORDS={
ar:"أ:أرنب,أسد,أناناس|ب:بطة,بالون,بيت|ت:تفاحة,تاج,تمساح|ث:ثعلب,ثلج,ثوب|ج:جمل,جزرة,جرس|ح:حصان,حليب,حمامة|خ:خروف,خبز,خيمة|د:دب,ديك,دراجة|ذ:ذرة,ذيل,ذهب|ر:رمان,ريشة,رسالة|ز:زرافة,زهرة,زورق|س:سمكة,سلحفاة,سيارة|ش:شمس,شجرة,شمسية|ص:صندوق,صقر,صابون|ض:ضفدع,ضوء,ضفيرة|ط:طائرة,طبل,طاووس|ظ:ظرف,ظل,ظبي|ع:عصفور,عسل,عنب|غ:غيمة,غزال,غابة|ف:فراشة,فيل,فانوس|ق:قمر,قارب,قبعة|ك:كرة,كتاب,كعكة|ل:ليمون,لعبة,لؤلؤة|م:موز,مفتاح,مظلة|ن:نجمة,نحلة,نخلة|ه:هدية,هلال,هدهد|و:وردة,ورقة,وسادة|ي:يد,ياسمين,يقطينة",
de:"A:Apfel,Ameise,Affe|B:Ball,Biene,Baum|C:Clown,Chamäleon,Cello|D:Drache,Delfin,Dose|E:Ente,Elefant,Esel|F:Fisch,Frosch,Feder|G:Garten,Gans,Gurke|H:Hase,Hut,Haus|I:Igel,Insel,Iglu|J:Jacke,Joghurt|K:Katze,Kuchen,Koffer|L:Löwe,Lampe,Leiter|M:Maus,Mond,Muschel|N:Nest,Nuss,Nase|O:Ohr,Ofen,Orange|P:Pinguin,Papagei,Pilz|Q:Qualle,Quelle|R:Rakete,Regenbogen,Ring|S:Sonne,Seestern,Sand|T:Tiger,Tasse,Tulpe|U:Uhr,Uhu,Umhang|V:Vogel,Vase,Vulkan|W:Wolke,Wal,Wald|X:Xylofon|Y:Yak,Yacht|Z:Zebra,Zug,Zitrone",
en:"A:apple,ant,acorn|B:ball,bee,bear|C:cat,cake,cup|D:dog,duck,drum|E:egg,elephant,eagle|F:fish,frog,flower|G:goat,garden,guitar|H:hat,house,honey|I:igloo,island,iguana|J:jam,jar,jellyfish|K:kite,key,kangaroo|L:lion,lemon,lamp|M:moon,mouse,milk|N:nest,nut,nose|O:orange,owl,octopus|P:penguin,pear,piano|Q:queen,quilt|R:rainbow,rabbit,ring|S:sun,star,snail|T:tree,tiger,turtle|U:umbrella,unicorn|V:violin,vase,van|W:whale,window,water|X:xylophone|Y:yoyo,yak|Z:zebra,zoo"};
const NUM_WORDS={ar:"واحد اثنان ثلاثة أربعة خمسة ستة سبعة ثمانية تسعة عشرة",de:"eins zwei drei vier fünf sechs sieben acht neun zehn",en:"one two three four five six seven eight nine ten"};
// What every page teaches: the letters or the number (shown on the page) and the words that belong to them.
function lesson(cat,lg,n){
  if(cat==="numbers"){const w=(NUM_WORDS[lg]||NUM_WORDS.en).split(" ");return Array.from({length:n},(_,i)=>({focus:(i+1).toLocaleString(lg==="ar"?"ar-EG":"en"),focusWord:w[i]||""}))}
  if(cat!=="letters")return null;
  const m=Object.fromEntries((LETTER_WORDS[lg]||LETTER_WORDS.en).split("|").map(x=>{const[a,b]=x.split(":");return[a,b.split(",")]}));
  return letterGroups(lg,n).map(g=>{const w=g.map(l=>m[l][Math.floor(Math.random()*m[l].length)]);return{focus:g.join(" "),focusWord:w.join(" · "),words:w.join(", "),line:g.map((l,i)=>l+({ar:" مثل ",de:" wie "}[lg]||" is for ")+w[i]).join(lg==="ar"?"، ":", ")+"."}})}
// Last guard: "شجرة (ج)", a letter in brackets behind a word that does not start with it, is taken out.
function letterPairs(v){const n=x=>x.toLowerCase().replace(/[أإآ]/g,"ا");return String(v||"").replace(/([\p{L}\p{M}]+)\s*\((\p{L})\)/gu,(m,w,l)=>[w,w.replace(/^[وفبلك]?ال/,""),w.replace(/^[وفبلك]/,"")].some(x=>n(x).startsWith(n(l)))?m:w)}
// HERO2/HERO3 first, so "HERO" inside them is not replaced too early
// While the story is made it only holds the placeholders HERO, HERO2, HERO3 (the AI never sees the child's name).
// heroMark tidies the ways the model misspells them; heroName puts the real names in, as the very last step, in the browser.
const heroMark=v=>String(v||"").replace(/[\u0647\u062D]ERO(\d?)/g,"HERO$1").replace(/\bHero(\d?)(?=s?\b)/g,"HERO$1").replace(/هيرو/g,"HERO");
const putName=(v,mark,name)=>v.replace(new RegExp(mark+"s(?![\\p{L}])","gu"),()=>/[sßxz]$/i.test(name)?name+"’":name+"s").replace(new RegExp(mark,"g"),()=>name);
const heroName=v=>putName(putName(putName(heroMark(v),"HERO3",NAMES2[1]||""),"HERO2",NAMES2[0]||""),"HERO",NAME);
// The parent may write the child's name into the idea: it is turned into the placeholder before anything is sent.
// Every way it may be written counts: as saved, as chosen for this story (i: which hero) and in the other letters.
const allNames=(k,i)=>[...new Set([k.name,k.nameAr,k.nameLat,i?NAMES2[i-1]:NAME||wiz.storyName].flatMap(n=>[n,...spellings(n)]).map(x=>String(x||"").trim()).filter(x=>x.length>1))].sort((a,b)=>b.length-a.length);
function hideNames(v,k){v=String(v||"");[k,...heroesExtra()].forEach((h,i)=>allNames(h,i).forEach(n=>{v=v.replace(new RegExp("(^|[^\\p{L}])([ولبكف]?ـ?)"+reEsc(n)+"(?=s?(?![\\p{L}]))","giu"),(m,a,b)=>a+b+"HERO"+(i?i+1:""))}));return v}
const heroImg=v=>v.replace(/HERO3/g,"the third child").replace(/HERO2/g,"the second child").replace(/HERO/g,"the child");
const isAr=v=>/[\u0600-\u06FF]/.test(v||"");
function nameFor(k,lg){if(!k)return"";return(lg==="ar"?[k.nameAr,k.name].find(isAr):[k.nameLat,k.name].find(x=>x&&!isAr(x)))||""}
/* Slips of the story model inside Arabic text: a Chinese sign or an English word where an Arabic one belongs.
   The sign stands for the bare verb, so it also works with a prefix ("ي跳" becomes "يقفز", "ن助ه" becomes "نساعده"). */
const SLIP_HAN={"跳":"قفز","猜":"خمّن","助":"ساعد","帮":"ساعد","笑":"ضحك","玩":"لعب","听":"سمع","學":"تعلّم","学":"تعلّم","画":"رسم","開":"فتح","开":"فتح","跑":"ركض","吃":"أكل","喝":"شرب","问":"سأل","問":"سأل","看":"شاهد","喊":"صرخ","爱":"حب","愛":"حب","找":"بحث","想":"فكّر"};
const SLIP_EN={excited:"متحمس/ة",happy:"سعيد/ة",ready:"جاهز/ة",sad:"حزين/ة",tired:"متعب/ة",hungry:"جائع/ة",scared:"خائف/ة",afraid:"خائف/ة",brave:"شجاع/ة",proud:"فخور/ة",sorry:"آسف/ة",wow:"واو",okay:"حسنًا",ok:"حسنًا",yes:"نعم",no:"لا",hello:"مرحبًا",hi:"مرحبًا",great:"رائع",wonderful:"رائع",cool:"رائع",amazing:"مذهل",beautiful:"جميل",fun:"ممتع",magic:"سحري",please:"من فضلك",thanks:"شكرًا",friend:"صديق/ة",friends:"أصدقاء",together:"معًا",adventure:"مغامرة",happily:"بسعادة",suddenly:"فجأة",then:"ثم",very:"جدًا"};
function slips(v,lg,girl,names){if(lg!=="ar"||typeof v!=="string")return v;const own=new Set(String(names||"").toLowerCase().split(/[^a-z]+/));
  return v.replace(/[\u3400-\u9FFF]+/g,m=>SLIP_HAN[m]||SLIP_HAN[m[0]]||m)
    .replace(/(^|[^A-Za-z])([A-Za-z]{2,})(?![A-Za-z])/g,(m,a,w)=>{const x=SLIP_EN[w.toLowerCase()];return x&&!own.has(w.toLowerCase())?a+(girl?x.replace("/",""):x.replace("/ة","")):m})}
/* Small typing slips: "و بدأ" becomes "وبدأ", and a space follows the end of a sentence. */
function tidyAr(v,lg,letters){return lg!=="ar"||typeof v!=="string"?v:(letters?v:v.replace(/(^|[\s«(])و\s+(?=[\u0621-\u064A]{2})/g,"$1و")).replace(/([.!?؟])(?=[\u0621-\u064A])/g,"$1 ").replace(/(^|[^\u0621-\u0652])([وفبلك]?)هذا(?=\s+ال(?!خليفة|علامة|راوية)(?:[\u0621-\u0652]+ة|فوضى|حلوى|ذكرى|موسيقى)(?![\u0621-\u0652]))/g,"$1$2هذه")}
/* The AI gets an everyday name of the same gender instead of the child's name. With a bare placeholder it wrote
   "وجد HERO" for a girl; with a name the verbs and endings come out right. The answer is turned back into HERO at once. */
const STAND={ar:{girl:["مريم","زينب","ليلى","هبة"],boy:["يوسف","مروان","إلياس","زكريا"]},de:{girl:["Lena","Klara","Marie","Frida"],boy:["Paul","Emil","Leon","Anton"]},en:{girl:["Emma","Lucy","Nora","Molly"],boy:["Leo","Henry","Oliver","Jack"]}};
function standIns(k,lg){const all=[k,...heroesExtra()],taken=all.flatMap((h,i)=>allNames(h,i)).concat(wiz.idea||"",wiz.extra||"",(wiz.prev&&wiz.prev.summary)||"").join(" ").toLowerCase(),out=[];
  all.forEach(h=>{const l=(STAND[lg]||STAND.en)[h.gender==="girl"?"girl":"boy"];out.push(l.find(n=>!taken.includes(n.toLowerCase())&&!out.includes(n))||l.find(n=>!out.includes(n)))});return out}
const maskNames=(v,st)=>[2,1,0].reduce((a,i)=>st[i]?a.replace(new RegExp("HERO"+(i?i+1:"")+"(?!\\d)","g"),()=>st[i]):a,String(v||""));
function unmaskNames(v,st,lg){if(typeof v!=="string")return v;
  st.forEach((n,i)=>{const H="HERO"+(i?i+1:"");
    if(lg==="ar"){v=v.replace(new RegExp("(^|[^\\p{L}\\p{M}])([وفبلك]{0,2}ـ?)"+n+"[\\u064B-\\u0652]?(?!\\p{L})","gu"),(m,a,b)=>a+b+H);
      const lat=(NAMES_AR.split("|").find(x=>x.startsWith(n+":"))||":").split(":")[1];if(lat)v=v.replace(new RegExp("\\b(?:"+lat.replace(/,/g,"|")+")\\b","g"),H)}
    else v=v.replace(new RegExp("(^|[^\\p{L}])"+n+"(?=(?:['’]?s)?(?!\\p{L}))","gu"),(m,a)=>a+H)});
  return v}
const deepStr=(o,f)=>typeof o==="string"?f(o):Array.isArray(o)?o.map(x=>deepStr(x,f)):o&&typeof o==="object"?Object.fromEntries(Object.entries(o).map(([a,b])=>[a,deepStr(b,f)])):o;
/* Safety net for Arabic: a masculine verb right before a girl's name. Verbs that can also have her as the object
   (وجد, لاحظ ...) are only changed when another object follows ("وجد آنا أرنبًا"). */
const FEM="قال:قالت|فكّر:فكّرت|فكر:فكرت|ذهب:ذهبت|ابتسم:ابتسمت|ضحك:ضحكت|ركض:ركضت|كان:كانت|بدأ:بدأت|شعر:شعرت|صرخ:صرخت|قفز:قفزت|مشى:مشت|جلس:جلست|وقف:وقفت|نام:نامت|استيقظ:استيقظت|عاد:عادت|وصل:وصلت|دخل:دخلت|خرج:خرجت|أجاب:أجابت|ردّ:ردّت|رد:ردت|هتف:هتفت|همس:همست|أراد:أرادت|حاول:حاولت|اقترب:اقتربت|قرر:قررت|قرّر:قرّرت|تساءل:تساءلت|رقص:رقصت|فرح:فرحت|خاف:خافت|نظر:نظرت|لعب:لعبت|أكل:أكلت|شرب:شربت|وضع:وضعت|فتح:فتحت|أصبح:أصبحت|صار:صارت|غنّى:غنّت|خبز:خبزت|تعلّم:تعلّمت|تعلم:تعلمت|يقول:تقول|يضحك:تضحك|يلعب:تلعب|يركض:تركض|يبتسم:تبتسم".split("|").map(x=>x.split(":"));
const FEM_OBJ="وجد:وجدت|لاحظ:لاحظت|اكتشف:اكتشفت|رأى:رأت|أخذ:أخذت|حمل:حملت|أحضر:أحضرت|رسم:رسمت".split("|").map(x=>x.split(":"));
let FEM_RE=null;
function agreeAr(v,girls){if(typeof v!=="string"||!girls.length)return v;const m1=Object.fromEntries(FEM),m2=Object.fromEntries(FEM_OBJ),names=girls.map(reEsc).join("|");
  const re=(m,tail)=>new RegExp("(^|[^\\p{L}\\p{M}])([وف]?)("+Object.keys(m).join("|")+")(\\s+(?:"+names+"))(?![\\p{L}\\d])"+tail,"gu");
  return v.replace(re(m1,""),(x,a,b,c,d)=>a+b+m1[c]+d).replace(re(m2,"(?=\\s+[\\p{L}\\p{M}]+ًا?(?!\\p{L}))"),(x,a,b,c,d)=>a+b+m2[c]+d)}
/* Picture sentences: the model likes to write "a young girl" or "one boy with blond hair and a red shirt" for the hero. The hero's
   looks are known from the child profile, so it becomes "the child" (unless another character looks like that). */
function heroPic(v,cast){v=heroImg(String(v||""));
  const start=x=>String(x||"").toLowerCase().replace(/^(?:an?|one|the) /,"").split(/[^a-z'-]+/).filter(Boolean).slice(0,4).join(" "),looks=(Array.isArray(cast)?cast:[]).map(c=>start(c&&c.look)).filter(Boolean);
  if(!/the child\b/i.test(v))v=v.replace(/\b(?:a|one|the) (?:(?:young|little|small|happy|cheerful|smiling|curious|brave) )*(?:girl|boy|child)\b/i,(m,at)=>looks.some(l=>(start(v.slice(at))+" ").startsWith(l+" "))?m:"the child");
  return v.replace(/(the child),? with (?:[a-z-]+,? ){1,4}hair(?:(?:,| and|, and) (?:wearing )?(?:an? )?(?:[a-z-]+ ){1,3}(?:shirt|t-shirt|dress|jacket|sweater|hoodie|coat|overalls|pants|trousers|shorts))*/i,"$1")}
function validate(js,n){
  if(!js||typeof js!=="object")throw new Error("not an object");
  const str=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
  if(!str(js.title,120))throw new Error("title");
  if(!Array.isArray(js.pages)||js.pages.length<n)throw new Error("pages "+(js.pages?.length||0)+"/"+n);
  const pages=js.pages.slice(0,n).map((p,i)=>{
    if(!p||!str(p.text,1200))throw new Error("page "+(i+1));
    const img=typeof p.image==="string"?ipSafe(heroPic(p.image,js.cast).slice(0,400)):"";
    return{text:heroMark(p.text.trim()),img,scene:SCENES.includes(p.scene)?p.scene:"forest",time:TIMES.includes(p.time)?p.time:"day",pose:p.mood==="happy"?"happy":"",animal:p.companion_present!==false,focus:typeof p.focus==="string"&&p.focus.trim().length<=3?p.focus.trim():"",focusWord:typeof p.focus_word==="string"?p.focus_word.trim().slice(0,80):""}});
  if(js.unsafe===true)throw {code:"unsafe"};
  // The model sometimes copies "the child" (meant only for picture sentences) into the title or text: use the name instead (single hero only).
  const fix=v=>heroMark(NAMES2.length?v:v.replace(/\bthe child\b/gi,"HERO"));
  return{title:fix(js.title.trim()),cover_img:typeof js.cover_image==="string"?ipSafe(heroPic(js.cover_image,js.cast).slice(0,400)):"",companion_look:typeof js.companion_look==="string"?js.companion_look.slice(0,120):"",subtitle:str(js.subtitle,160)?fix(js.subtitle.trim()):"",description:str(js.description,400)?fix(js.description.trim()):"",moral:str(js.moral,200)?fix(js.moral.trim()):"",summary:str(js.summary,900)?js.summary.trim():"",companion_name:str(js.companion_name,40)?js.companion_name.trim():"",cast:(Array.isArray(js.cast)?js.cast:[]).filter(c=>c&&typeof c.look==="string"&&c.look.trim()).slice(0,6).map(c=>({name:typeof c.name==="string"?c.name.trim().slice(0,40):"",look:c.look.trim().replace(IP_NAMES,"").slice(0,120)})),pages};
}
/* Pictures of new stories: no famous (copyrighted) characters. Removes their names and asks for original designs. */
const IP_NAMES=/\b(Finn|Jake|Elsa|Anna|Olaf|Rudolph|Rudolf|Peppa|Mickey|Minnie|Pikachu|Shrek|Simba|Nemo|Dora|Bluey|Spider-?Man|Batman|Superman|Mario|Sonic|Paw Patrol|Chase|Marshall|Grinch|Frozen|Disney|Pixar)\b/gi;
function ipSafe(v){v=String(v||"").replace(IP_NAMES,"a friend").replace(/\s{2,}/g," ").trim();return v?v+", original character designs, not resembling any famous cartoon character":v}
/* Dialogue quotes in the story language; removes a stray "…" before a quote (the model copied it from the instructions). */
function fixQ(t,lg){t=String(t||"").replace(/…\s*(?=["„“«])/g,"");const o={de:["„","“"],ar:["«","»"],en:["“","”"]}[lg]||["“","”"];t=t.replace(/"([^"\n]{1,300})"/g,o[0]+"$1"+o[1]);
  // one quote style per language: also turn «x» / „x“ / “x” of the wrong language into the right one
  t=t.replace(/[«„“]([^«»„“”\n]{1,300})[»“”]/g,o[0]+"$1"+o[1]);
  // a straight quote left alone: before a word it opens, after a word it closes
  t=t.replace(/(^|[\s(])"(?=\S)/g,"$1"+o[0]).replace(/"/g,o[1]);
  // an opened quote that is never closed is closed at the end of its sentence
  const op=(t.split(o[0]).length-1),cl=(t.split(o[1]).length-1);if(op>cl&&o[0]!==o[1])t=t.replace(new RegExp(o[0]+"([^"+o[1]+"]*?)([.!?؟…])(?=\\s|$)(?![^"+o[0]+"]*"+o[1]+")"),(m,a,b)=>o[0]+a+b+o[1]);
  if((t.split(o[0]).length-1)>(t.split(o[1]).length-1)&&o[0]!==o[1])t=t.replace(/\s*$/,o[1]);
  return t}
// Famous names the model still invents in the story text get own names (unless the parent wrote them),
// and names inside picture sentences become the character's fixed look (the picture model does not know names).
const ALT_NAMES=["Lumo","Pino","Taro","Kimo","Nilo","Rio"];
const reEsc=v=>v.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
function castFix(js){const parent=[wiz.idea,wiz.extra].join(" "),map={};let n=0;
  const ren=v=>typeof v==="string"?v.replace(IP_NAMES,m=>new RegExp("\\b"+reEsc(m)+"\\b","i").test(parent)?m:(map[m.toLowerCase()]=map[m.toLowerCase()]||ALT_NAMES[n++%ALT_NAMES.length])):v;
  ["title","subtitle","description","moral","companion_name"].forEach(k=>js[k]=ren(js[k]));js.pages.forEach(p=>p.text=ren(p.text));(js.cast||[]).forEach(c=>c.name=ren(c.name));
  const named=(js.cast||[]).filter(c=>c.name&&c.name.length>1&&/^[\p{L} '-]+$/u.test(c.name));
  const sw=v=>{if(!v)return v;named.forEach(c=>{v=v.replace(new RegExp("(^|[^\\p{L}])"+reEsc(c.name)+"(?![\\p{L}])","gu"),"$1"+c.look)});if(js.companion_name&&js.companion_name.length>1)v=v.replace(new RegExp("(^|[^\\p{L}])"+reEsc(js.companion_name)+"(?![\\p{L}])","gu"),"$1the animal friend");return v};
  js.pages.forEach(p=>p.img=sw(p.img));js.cover_img=sw(js.cover_img)}
/* Arabic and German change verbs, adjectives and pronouns with the gender: say it with examples. */
function genderRule(k,lg){if(lg==="en")return"";const g=x=>x.gender==="girl";
  return " "+[k,...heroesExtra()].map((x,i)=>{const H="HERO"+(i?i+1:"");return lg==="ar"?`${H} is a ${g(x)?`girl, so every verb, adjective and pronoun about her is feminine, also when she speaks about herself («أنا سعيدة»، قالت ${H}؛ وجدت ${H})`:`boy, so every verb, adjective and pronoun about him is masculine, also when he speaks about himself («أنا سعيد»، قال ${H}؛ وجد ${H})`}.`:`${H} is a ${g(x)?"girl (sie, ihr)":"boy (er, sein)"}.`}).join(" ")}
function storyPrompt(k,lg,an){
  const lname={ar:"Arabic (Modern Standard, simple, with no diacritics unless needed)",de:"German",en:"English"}[lg];
  // Only the plan of the book: every page is written out in full in step 2, so short pages mean less waiting.
  const ageG=`${k.age<=4?"ages 3-4, simple sentences and gentle words":k.age<=7?"ages 5-7, lively and fun, with a little problem to solve":"ages 8-10, richer vocabulary, a plot with surprises, character growth"}. This is the plan of the book: ${wiz.cat==="letters"||wiz.cat==="numbers"?"3-4 short, complete sentences per page":"2-3 short, complete sentences per page (about 25-35 words)"} that say what happens, with one line of dialogue. Every page is written out in full later`;
  return `You write safe, gentle, warm illustrated children's stories. Write ONE story and answer ONLY with JSON.

Hero: a ${k.gender==="girl"?"girl":"boy"}, age ${k.age}, called HERO.${k.likes?` Likes: ${hideNames(k.likes,k)}.`:""}${heroesExtra().map((x,i)=>`\nAlso a hero (sibling or friend, equally important, together on most pages): a ${x.gender==="girl"?"girl":"boy"}, age ${x.age}, called HERO${i+2}.${x.likes?` Likes: ${hideNames(x.likes,k)}.`:""}`).join("")}${heroesExtra().length?`\nIn every "image" sentence call them "the child"${heroesExtra().map((x,i)=>i?', "the third child"':', "the second child"').join("")} and show all of them together when they are on the page.`:""}
Category: ${OPT.cat[wiz.cat][0]}.
${wiz.cat==="letters"?`This story teaches letters: the WHOLE ${lname} alphabet, in order, with one word for each. The words are fixed for each page: ${wiz.lesson.map((x,i)=>`page ${i+1}: ${x.words}`).join("; ")}. Every page must contain all of its words (with the right grammar endings), woven into the story in a playful way (finding an object, a sound, a little game, a rhyme, a guess). Never write single letters and do not explain them in the text: the book shows the letters itself. In "cover_image" and every "image" never mention letters, alphabet, words, books, signs or writing (pictures cannot show letters correctly).`:""}${wiz.cat==="numbers"?`This story teaches numbers: ${wiz.lesson.map((x,i)=>`page ${i+1} teaches ${x.focus} (${x.focusWord})`).join(", ")}. Say the number clearly in the page text and let the hero count exactly that many things. In "image" describe exactly that many of the counted objects.`:""}
${wiz.idea?`Parent's idea: ${hideNames(wiz.idea,k)}`:"Invent a fresh idea that fits the category."}${wiz.idea||wiz.extra?"\nIf the parent names other characters (friends, siblings, pets), use exactly those names and roles and do not replace them with other characters.":""}
${wiz.extra?`Extra wishes: ${hideNames(wiz.extra,k)}`:""}
Lesson: ${wiz.moral==="none"||!OPT.moral[wiz.moral]?"no explicit lesson":OPT.moral[wiz.moral][0]}.
Animal friend: ${an==="none"?"none":OPT.animal[an][0]} (give it a short friendly name).
Language of ALL story text (title, subtitle, description, moral and every page): ${lname}. Never put an English sentence or word into story text that is not English. In German always write the umlauts and ß correctly (Bäckerin, schön, groß), never "Backerin" or "schon" for "schön". No English words such as "ever", "okay" or "cool" in German or Arabic text. Use only one kind of quotation marks and always close them. Write every name (also the animal friend's name) in the letters of ${lname}. In the title and all story text always call the hero HERO, never "the child".${genderRule(k,lg)} Only "summary", "image", "cover_image" and "companion_look" are in English.
Writing level: ${ageG}.${SM_CFG.prompt?`\nExtra instructions from the StoryMe editor (follow them if they are safe): ${SM_CFG.prompt}`:""}
If the parent's idea or wishes are not suitable for young children (violence, weapons, adult or scary content), answer only {"unsafe":true}.
Write like a warm, playful storyteller reading aloud to a child: sentences that sound good out loud, fun sound words (e.g. Boing! Whoosh! / Plopp! Hui! / بوم! طق طق! ووووش!), one small say-along phrase used at most once on a few pages, gentle humour, and now and then a little question to the child, written in ${lname} (for example "${{ar:"هل تعرف ماذا حدث بعد ذلك؟",de:"Was glaubst du, was dann passiert?",en:"Can you guess what happened next?"}[lg]}"). Put everything characters say in quotation marks (Arabic «like this», German „so wie hier“, English “like this”).${lg==="de"?" Use correct German grammar, articles and genders (e.g. das Rentier, ein kleines Rentier, der Drache).":""}
Exactly ${wiz.len} pages: clear beginning, coherent middle, happy satisfying ending on the last page.
Make it entertaining: every page brings something NEW (a new place, a surprise, a funny moment, a small problem or how it is solved), with details the child can imagine (colours, sounds, smells) and what the characters feel. Characters talk in natural, different sentences. NEVER repeat a sentence or the same dialogue (no "«Thanks!» said X. «Thanks!» said Y." loops), and never fill a page with only greetings or thanks. No violence, no fear beyond mild suspense, no unsafe actions to copy, no brands, no real people. Every character is your own new invention: never use the names, looks or worlds of characters from films, TV, books or games (for example Finn, Jake, Elsa, Anna, Olaf, Rudolph, Peppa, Paw Patrol), and never describe such a look in "image".
${wiz.prev?`This is part ${(wiz.prev.part||1)+1} of a series. Keep continuity with the previous part. Previous summary: ${hideNames(wiz.prev.summary,k)}`:""}

For each page choose "scene" from: ${SCENES.join(", ")}; "time" from: day, sunset, night; "mood": happy or calm; "companion_present": true/false; "image": ONE short English sentence (at most 20 words) describing only what the picture shows (action, place, light, mood), no names, no text in the picture. The hero is always called exactly "the child", never "a boy" or "a girl", and the hero's hair, clothes and age are never described (they are fixed already). Every other character on that page (friends, animals, family) must be in the "image" sentence, described by a short fixed English look that you repeat with exactly the same words on every page (for example "a small brown reindeer with a red scarf" or "a boy with curly black hair and a green jacket"), never by name. Show only animals that are part of the story. Every character who speaks or acts on a page must be in that page's "image" sentence. Each character appears only once in a picture (one hero, one of each friend or animal): say "one" (for example "one small reindeer"). List every such character (not the hero, not the animal friend) in "cast" with exactly the look words you use in the image sentences.

JSON shape:
{"title":"","subtitle":"","description":"one sentence in ${lname}","moral":"","companion_name":"","companion_look":"short English look of the animal friend (colours, features)","cast":[{"name":"name as in the story text","look":"the fixed short English look used in every image sentence"}],"cover_image":"English sentence for the cover picture, with the child","summary":"3-4 sentences in English describing the whole plot, characters and places, for a future sequel","pages":[{"text":"","scene":"","time":"","mood":"","companion_present":true,"image":""}]}`;
}
async function aiJSON(p,lang){
  const sys="You are a children's book author. Reply with one JSON object only.";
  const tryOnce=async(url,body)=>{
    let r;try{r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})}catch(e){throw {code:"busy"}}
    if(r.status===429||r.status===402||r.status>=500){let q="";try{q=(await r.json()).error}catch(e){}throw {code:q==="quota"?"quota":"busy"}}
    // A service sometimes answers with an empty or cut-off body: treat it as "busy" so we try again.
    let c="";
    if((r.headers.get("Content-Type")||"").includes("event-stream")&&r.body){
      // Streamed answer: lines "data: {\"response\":\"…\"}" until "data: [DONE]".
      const rd=r.body.getReader(),dec=new TextDecoder();let buf="";
      for(;;){const {done,value}=await rd.read();if(done)break;buf+=dec.decode(value,{stream:true});let i;
        while((i=buf.indexOf("\n"))>=0){const ln=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!ln.startsWith("data:"))continue;const d=ln.slice(5).trim();if(d==="[DONE]")continue;try{const o=JSON.parse(d);c+=typeof o.response==="string"?o.response:(o.choices?.[0]?.delta?.content||"")}catch(e){}}}
        if(window.__genProg)window.__genProg(c);
    }else{
      const txt=await r.text();let j=null;try{j=JSON.parse(txt)}catch(e){throw new Error("empty answer")}
      if(j&&j.error)throw {code:j.error==="quota"?"quota":"busy"};
      c=j?.choices?.[0]?.message?.content||"";
    }
    c=c.replace(/^```(json)?/,"").replace(/```$/,"").trim();
    const a=c.indexOf("{"),z=c.lastIndexOf("}");if(a<0||z<a)throw new Error("empty answer");
    return JSON.parse(c.slice(a,z+1));
  };
  // 1st choice: our own Workers AI. 2nd choice (if that fails): the old free service.
  let first=null;
  // Two tries with our own service (1st streamed, 2nd in one piece), then the old free service.
  for(let k=0;k<2;k++){
    try{return await tryOnce(IMG_API+"/text?t="+encodeURIComponent(TK||""),{system:sys,user:p,stream:k===0,lang})}
    catch(e){if(e&&e.code==="unsafe")throw e;first=e;if(e&&e.code==="quota")break;report("story","try "+(k+1)+" "+((e&&(e.code||e.message))||"?"))}
  }
  try{return await tryOnce("https://text.pollinations.ai/openai",{model:"openai",messages:[{role:"system",content:sys},{role:"user",content:p}],response_format:{type:"json_object"},seed:Math.floor(Math.random()*1e6)})}
  catch(e){throw first&&first.code==="quota"?first:{code:"busy"}}
}
function genUI(stage,err){
  const st=t("st");
  return `<ul class="stages">${st.map((s,i)=>`<li class="${i<stage?"ok":i===stage?(err?"bad":"run"):""}">${esc(s)}</li>`).join("")}</ul>${!err&&stage<2?`<p class="muted">${t("genWait")}</p>`:""}${err?`<p class="err">${esc(err)}</p><div class="row"><button id="gRetry">${t("retry")}</button><button class="alt" id="gBack">${t("back")}</button></div>`:""}`;
}
function bindGen(){const r=$("#gRetry"),b=$("#gBack"),rd=$("#gRead"),nw=$("#gNew"),lb=$("#gLib");if(nw)nw.onclick=()=>{wiz.gen=null;wiz.step=0;wiz.prev=null;renderWiz();window.scrollTo(0,0)};if(lb)lb.onclick=()=>{wiz.gen=null;wiz.step=0;wiz.prev=null};if(r)r.onclick=()=>{wiz.gen=null;generate()};if(b)b.onclick=()=>{wiz.gen=null;renderWiz()};if(rd)rd.onclick=()=>{const s=cache.stories.find(x=>x.id===rd.dataset.id);wiz.gen=null;wiz.step=0;wiz.prev=null;openReader(s)}}
function setGen(html){wiz.gen=html;if(location.hash==="#create")renderWiz()}
function heroesExtra(){return (wiz.with||[]).map(id=>cache.kids.find(x=>x.id===id)).filter(Boolean).slice(0,2)}
/* Fix words in the wrong script inside the story text. Returns how many such words were left and removed. */
// letters of scripts no story uses (Chinese, Japanese, Korean, Cyrillic, Hebrew, Hindi, Thai): the model sometimes slips one in ("ي跳")
const FOREIGN=/[\u0400-\u04FF\u0590-\u05FF\u0900-\u097F\u0E00-\u0E7F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/;
function fixScript(js,lg,k){
  const ar=lg==="ar";
  const keep=new Set(["HERO","HERO2","HERO3"]);
  let n=0;
  const fx=v=>{if(typeof v!=="string")return v;
    v=hideNames(heroMark(v),k);
    const wrong=ar?/[A-Za-z][A-Za-z'’-]*/g:/[\u0600-\u06FF][\u0600-\u06FF\u064B-\u065F]*/g;
    v=v.replace(ar?/\s*\([^()]*[A-Za-z][^()]*\)/g:/\s*\([^()]*[\u0600-\u06FF][^()]*\)/g,m=>[...keep].some(x=>m.includes(x))?m:"");          // "تنين (dragon)" -> "تنين"
    v=slips(v,lg,k.gender==="girl");
    v=v.replace(new RegExp("\\S*"+FOREIGN.source+"+\\S*","g"),()=>(n++,""));
    v=v.replace(wrong,w=>/^HERO\d?$/.test(w)||keep.has(w)?w:(n++,""));
    if(lg==="de")v=v.replace(/\b(ever)\b/g,()=>(n++,"aller Zeiten")).replace(/\b(okay|yeah|yes|cool|wow)\b(?=[\s!.,])/gi,w=>(n++,{okay:"gut",yeah:"ja",yes:"ja",cool:"toll",wow:"oh"}[w.toLowerCase()]));
    return tidyAr(v,lg,wiz.cat==="letters").replace(/ {2,}/g," ").replace(/ ([،,.!?؟])/g,"$1").replace(/([:،,])[!?؟.]+/g,"$1").trim()};
  js.title=fx(js.title);js.subtitle=fx(js.subtitle);if(js.moral)js.moral=fx(js.moral);if(js.description)js.description=fx(js.description);
  js.pages.forEach(p=>{p.text=fx(p.text)});
  return n}
/* Step 2: every page is written out in full at the same time (one request per page, in parallel).
   The plan model writes short pages; this makes them longer, livelier and in better language (about 4 s for all pages).
   If a page fails or comes back strange, the short page stays. */
async function expandPages(js,k,lg){
  const st=standIns(k,lg);
  const lname={ar:"Arabic (Modern Standard, simple, no diacritics)",de:"German",en:"English"}[lg];
  const len=k.age<=4?"40-55 words, 4-5 simple sentences":k.age<=7?"60-80 words, 5-7 sentences":"90-120 words, 7-9 sentences";
  const q={ar:"«Arabic quotes»",de:"„German quotes“",en:"“English quotes”"}[lg];
  const plan=js.pages.map((p,i)=>`${i+1}. ${p.text}`).join("\n");
  const who=`HERO is a ${k.age}-year-old ${k.gender==="girl"?"girl":"boy"}`+heroesExtra().map((x,i)=>`, HERO${i+2} is a ${x.age}-year-old ${x.gender==="girl"?"girl":"boy"}`).join("");
  const sys=`You are a warm, funny children's book author writing in ${lname}. Reply with the page text only.`;
  const SND={ar:["بوم!","ووووش!","طق طق!","هوب!","شششش!","بلوب!","تك تك!","زززز!","دق دق!","واو!","فرررر!","طاخ!"],de:["Bumm!","Wusch!","Klopf klopf!","Hopp!","Psst!","Blubb!","Tick tack!","Summ!","Platsch!","Juhu!","Flatter!","Knack!"],en:["Boom!","Whoosh!","Knock knock!","Hop!","Shhh!","Bloop!","Tick tock!","Buzz!","Splash!","Hooray!","Flutter!","Crack!"]}[lg];
  // fixed looks of the other characters, so the IMAGE line of every page draws them the same way
  const looks=[...(js.cast||[]).map(c=>c.look),js.companion_look?"the animal friend: "+js.companion_look:""].filter(Boolean).join("; ")||"short fixed English looks";
  const one=async(i)=>{
    const pg=js.pages[i],ls=(wiz.lesson||[])[i],teach=!ls?"":ls.words?` All of these words must be in your text (with the right grammar endings), each in a DIFFERENT playful way (a game, a sound, finding something, a guess), never the same sentence pattern twice: ${ls.words}. Never write single letters and do not explain them: the book shows the letters itself.`:` This page teaches the number ${ls.focus} (${ls.focusWord}): say it clearly and let the hero count exactly that many things.`;
    const user=`Plan of a children's story (${js.pages.length} pages; ${who}; keep these names exactly):\n${plan}\n\nRewrite ONLY page ${i+1} as a full, lively page in ${lname}: ${len}.${(pg.img||pg.image)?` The picture of this page shows: "${String(pg.img||pg.image).replace(/, original character designs.*$/,"")}". Build the page around this scene; do not bring in new characters.`:""} Keep what happens on this page and the same names, do not add any new character or name that is not already in the plan, start right away with what is NEW on this page (do not describe again the place, the weather or the friends from earlier pages), add something fun or surprising, details the child can imagine, feelings, and natural dialogue in ${q} with words that are not used on other pages (no catchphrase, no repeated greeting). Put everything characters say in ${q}.${lg==="de"?" Use correct German grammar, articles and genders.":""}${genderRule(k,lg)} Do not write "said ..." after every sentence: leave it out when it is clear who speaks, or show it with a gesture. If it fits naturally, use this sound word once as an exclamation on its own (never as a noun inside a sentence): ${SND[i%SND.length]}${teach}${i===js.pages.length-1?" It is the last page: finish what this story is about and end it warm and happy, without starting a new topic.":""} No violence or fear. Do not write the page number. Reply with the page text only, no quotes around it, no other language. Then, on a new last line, write IMAGE: followed by ONE English sentence (at most 30 words) describing exactly what the picture of YOUR page text must show: the main action, every character who is in the scene (the hero as "the child"${heroesExtra().length?', the others as "the second child"'+(heroesExtra().length>1?' and "the third child"':''):''}, everyone else with these fixed looks: ${looks}), the important objects (with their colours, for example a hat) and the place. No names in the IMAGE line.`;
    const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),15000);
    try{const r=await fetch(IMG_API+"/text?t="+encodeURIComponent(TK||""),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({system:maskNames(sys,st),user:maskNames(user,st),task:"page",lang:lg}),signal:ctl.signal});
      if(!r.ok)return;const j=await r.json();let t=unmaskNames(String(j?.choices?.[0]?.message?.content||""),st,lg).trim();
      // the picture is described from the FINAL page text, so text and picture tell the same thing
      const im=t.split(/\s*\**\s*IMAGE\s*:\s*\**\s*/);let newImg="";if(im.length>1){t=im[0].trim();newImg=im.slice(1).join(" ").replace(/\s+/g," ").trim()}
      t=t.replace(/^["“„«]|["”“»]$/g,"").replace(/^(page|seite|صفحة)\s*\d+[:.\-]?\s*/i,"");
      const n=t.split(/\s+/).length,old=js.pages[i].text.split(/\s+/).length;
      // a few words in the wrong script are cleaned later (fixScript); only a page full of them is dropped
      const bad=(lg==="ar"?t.replace(/HERO\d?/g,"").match(/[A-Za-z]{3,}/g):t.match(/[\u0600-\u06FF]{2,}/g))||[];
      // pages that teach letters/numbers must still contain every word of that page
      // (most of their words must still be there; the letters themselves are shown on the page card anyway)
      const words=ls&&ls.words?ls.focusWord.split(" · ").map(w=>w.replace(/ة$/,"").toLowerCase()):[],hits=words.filter(w=>t.toLowerCase().includes(w)).length,keepsWords=hits>=Math.ceil(words.length*0.8);
      if(n>old&&n<260&&bad.length<=4&&keepsWords&&!/[{}]/.test(t)&&!FOREIGN.test(t)){js.pages[i].text=t;if(newImg.length>25&&newImg.length<400&&!/[\u0600-\u06FF]/.test(newImg)&&!FOREIGN.test(newImg))js.pages[i].img=ipSafe(heroPic(newImg,js.cast));return true}
      report("story","page "+(i+1)+" kept short: n "+n+" bad "+bad.length+" words "+hits+"/"+words.length);return false;
    }catch(e){return false}finally{clearTimeout(tm)}};
  const done=await Promise.all(js.pages.map((_,i)=>one(i)));
  // pages that were not written out get one more try (at the same time)
  await Promise.all(done.map((ok,i)=>ok?null:one(i)));
  // last guard: a sentence that appears twice on the same page is removed
  js.pages.forEach(p=>{const seen=new Set();p.text=String(p.text||"").split(/(?<=[.!?؟])\s+/).filter(s=>{const key=s.replace(/[«»"„“”\s]/g,"");if(key.length>12&&seen.has(key))return false;seen.add(key);return true}).join(" ")});
}
async function generate(){
  if(wiz.running)return;
  const k=cache.kids.find(x=>x.id===wiz.kid);if(!k)return;
  const lg=wiz.lang||k.lang||L,an=wiz.animal||k.animal||"none";
  if(PAY_ON&&!USER){toast(t("needLogin"));openAuth("up");return}
  if(PAY_ON&&ME&&!(ME.credits>0)){if(ME.bonusPending){toast(t("verifyBonus"));location.hash="#account";return}toast(t("noCredits"));location.hash="#pricing";return}
  wiz.running=true;let stage=0;setGen(genUI(0));
  // Live progress while the story is written: "Writing your story · 3/8" (pages already written).
  window.__genProg=c=>{const li=document.querySelector("#wiz .stages li");if(!li)return;const n=Math.min((c.match(/"text"\s*:/g)||[]).length,wiz.len);li.textContent=t("st")[0]+" · "+n+"/"+wiz.len};
  try{
    const bad=/\b(kill|blood|gun|weapon|knife|sex|naked|nude|drug|töten|blut|waffe|messer|nackt|drogen)\b|قتل|دماء|سلاح|سكين|عاري|جنس|مخدر/i;
    if(bad.test([wiz.idea,wiz.extra,k.likes,k.name,k.nameLat||"",...heroesExtra().map(x=>x.name+" "+(x.likes||""))].join(" ")))throw {code:"unsafe"};
    NAME=wiz.storyName||nameFor(k,lg)||spell(k.name,lg,1)||k.name;NAMES2=heroesExtra().map(x=>nameFor(x,lg)||spell(x.name,lg,1)||x.name);
    if(lg==="ar"?k.nameAr!==NAME&&NAME!==k.name:k.nameLat!==NAME&&NAME!==k.name){const k2={...k};if(lg==="ar")k2.nameAr=NAME;else k2.nameLat=NAME;await put("kids",k2)}
    let js=null,lastErr;wiz.lesson=lesson(wiz.cat,lg,wiz.len);
    for(let a=0;a<4&&!js;a++){
      if(a&&!(lastErr&&lastErr.message==="wrong script"))await new Promise(z=>setTimeout(z,1500*a));   // short pause before trying again (not needed after a wrong-script answer)
      try{
        const sn=standIns(k,lg),raw=deepStr(await aiJSON(maskNames(storyPrompt(k,lg,an),sn),lg),v=>unmaskNames(v,sn,lg));
        stage=1;setGen(genUI(1));
        js=validate(raw,wiz.len);
        js.pages.forEach((p,i)=>{const l=(wiz.lesson||[])[i]||{};p.focus=l.focus||"";p.focusWord=l.focusWord||""});
        // Quality check: words in the wrong script (e.g. an English word in an Arabic story) are fixed here,
        // without writing the whole story again (that took 2-3 extra calls). Only a story full of them is written again.
        if(a<2){const left=fixScript(js,lg,k);if(left>6){report("story","wrong script "+left+", retry "+(a+1));js=null;throw new Error("wrong script")}if(left)report("story","fixed script "+left)}
      }catch(e){if(e&&e.code)throw e;lastErr=e;stage=0;setGen(genUI(0))}
    }
    if(!js)throw new Error(t("fail")+" ("+(lastErr?.message||"")+")");
    await expandPages(js,k,lg);fixScript(js,lg,k);
    stage=2;setGen(genUI(2));
    const part=wiz.prev?(wiz.prev.part||1)+1:1;
    let tk=null;
    if(PAY_ON){const r=await api("/start",{lang:lg,cat:wiz.cat,style:wiz.style,pages:wiz.len});if(r.error==="credits"){ME&&(ME.credits=0);toast(t("noCredits"));location.hash="#pricing";throw new Error(t("noCredits"))}if(!r.ticket)throw new Error(t("fail"));tk=r.ticket;if(ME)ME.credits=r.credits}
    castFix(js);
    if(lg==="ar"){const girls=[k,...heroesExtra()].map((x,i)=>x.gender==="girl"?"HERO"+(i?i+1:""):"").filter(Boolean);["title","subtitle","description","moral"].forEach(x=>js[x]=agreeAr(js[x],girls));js.pages.forEach(p=>{p.text=agreeAr(p.text,girls)})}
    if(wiz.cat==="letters")js.pages.forEach((p,i)=>{p.text=letterPairs(p.text)+" "+wiz.lesson[i].line});
    // the last step: the real names, and one style of quotation marks
    ["title","subtitle","description","moral"].forEach(x=>{if(js[x])js[x]=fixQ(heroName(js[x]),lg)});js.pages.forEach(p=>{p.text=fixQ(heroName(p.text),lg)});
    const story={tk,pv:3,id:uid(),created:Date.now(),lang:lg,cat:wiz.cat,style:wiz.style,animal:an,moralKey:wiz.moral,kidId:k.id,kid:{name:NAME,age:k.age,gender:k.gender||"boy",skin:k.skin,hairC:k.hairC,hair:k.hair,shirt:k.shirt},kids2:heroesExtra().map((x,i)=>({id:x.id,name:NAMES2[i],age:x.age,gender:x.gender||"boy",skin:x.skin,hairC:x.hairC,hair:x.hair,shirt:x.shirt})),part,series:wiz.prev?(wiz.prev.series||wiz.prev.id):null,fav:false,mark:0,seed:uid(),...js};
    story.pp=picWords(story);   // the words of its pictures stay with the story, so they are never painted twice
    if(part>1&&!/\d/.test(story.title))story.title+=` · ${T[lg].part} ${part}`;
    await new Promise(r=>setTimeout(r,300));
    stage=3;setGen(genUI(3));
    await put("stories",story);
    wiz.gen=`${genUI(4)}<div class="card" style="margin-top:18px;max-width:520px"><h3 dir="auto" style="margin:0 0 6px">${esc(story.title)}</h3><p class="muted" style="margin:0 0 12px">${t("done")}</p><div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px"><button id="gRead" data-id="${story.id}">${t("read")}</button><button class="alt" data-dl="${story.id}">📄 PDF</button><button class="alt" id="gNew">✨ ${t("another")}</button><a class="btn ghost" href="#library" id="gLib">📚 ${t("nLib")}</a></div><div style="max-width:300px">${cover(story)}</div></div>`;
    if(location.hash==="#create")renderWiz();
  }catch(e){
    const msg=e?.code==="unsafe"?t("unsafe"):e?.code==="quota"?t("quota"):e?.code==="busy"?t("busy"):(e?.message||t("fail"));
    if(e?.code!=="unsafe")report("story",(e?.code||"")+" "+(e?.message||"")+" stage "+stage+" cat "+wiz.cat+" lang "+wiz.lang);
    setGen(genUI(stage,msg));
  }finally{wiz.running=false}
}
