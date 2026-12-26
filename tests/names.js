// Names and texts in stories, without a browser. Run: node tests/names.js
//  - famous first names (Anna, Finn, Elsa) stay, "Annas" and "Jonas’" are right, nothing is sent with the real name
//  - an Arabic story shows the name in Arabic letters, a German one in Latin letters
//  - stray signs and English words in Arabic text are repaired, older stories are shown right
//  - every example page has its recording
const fs=require("fs"),rd=f=>fs.readFileSync("src/js/"+f,"utf8"),s=rd("75-generate.js"),st=rd("40-storage.js");let bad=0,good=0;
const eq=(a,b,m)=>{const ok=a===b;if(ok)good++;else{bad++;console.log("❌",m,"\n   got  "+a+"\n   want "+b)}};
const cut=(src,a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);if(i<0||j<0)throw new Error("not found: "+a);return src.slice(i,j)};
const code=rd("58-names.js")+cut(s,"// The whole alphabet is always taught","function storyPrompt(")+cut(s,"const FOREIGN=","/* Step 2: every page")+cut(st,"function tidyStory(","async function load(");
const mk=(N,N2,kids,cat)=>new Function("NAME","NAMES2","heroesExtra","wiz","SCENES","TIMES","L","cache",code+";return{castFix,heroName,hideNames,fixScript,fixQ,validate,tidyStory,spell,nameFor,forName,lesson,letterPairs,LETTER_WORDS,standIns,maskNames,unmaskNames,agreeAr,genderRule}")(N,N2,()=>kids,{idea:"",extra:"",cat},[],[],"de",{kids:[]});

for(const [n,sib,lg,text,want] of [
 ["Anna","Mia","de",'HERO lachte. HEROs Hund bellte. "Hallo Hero!"',"Anna lachte. Annas Hund bellte. „Hallo Anna!“"],
 ["Elsa","Finn","de","HERO und HERO2 rannten. HERO2s Schuh.","Elsa und Finn rannten. Finns Schuh."],
 ["Jonas","Mia","de","Hero kam. HEROs Ball.","Jonas kam. Jonas’ Ball."],
 ["لينا","ميا","ar",'قالت HERO: "مرحبا" وHERO2 معها. هيرو سعيدة',"قالت لينا: «مرحبا» وميا معها. لينا سعيدة"],
 ["Finn","Mia","en","HERO's dog ran to Hero2.","Finn's dog ran to Mia."]]){
 const k={name:n},o=mk(n,[sib],[{name:sib}]),js=o.validate({title:"HERO",pages:[{text}],cast:[]},1);
 o.fixScript(js,lg,k);o.castFix(js);eq(js.pages[0].text.includes(n),false,n+": no real name while the AI works");
 eq(o.fixQ(o.heroName(js.pages[0].text),lg),want,n+" ("+lg+")");
 eq(o.hideNames(n+" und "+sib+" spielen, "+n+"s Hund",k),"HERO und HERO2 spielen, HEROs Hund",n+": idea of the parent")}

// slips of the model in Arabic text
const fixAr=(t,girl,cat)=>{const o=mk("لينا",[],[],cat),js=o.validate({title:"HERO",pages:[{text:t}],cast:[]},1);o.fixScript(js,"ar",{name:"لينا",gender:girl?"girl":"boy"});return o.fixQ(o.heroName(js.pages[0].text),"ar")};
eq(fixAr("بدأ الأرنب ي跳 بسرعة."),"بدأ الأرنب يقفز بسرعة.","Chinese sign after a prefix");
eq(fixAr("«نحن يجب أن ن助ه» و بدأ يفكر."),"«نحن يجب أن نساعده» وبدأ يفكر.","Chinese sign inside a word, separate waw");
eq(fixAr("«أنا excited!» قالت HERO.",1),"«أنا متحمسة!» قالت لينا.","English word, girl");
eq(fixAr("«أنا excited!» قال HERO."),"«أنا متحمس!» قال لينا.","English word, boy");
eq(fixAr("ضغط على الزر.猜 آدم أن الحرف هنا."),"ضغط على الزر. خمّن آدم أن الحرف هنا.","space after a sentence");
eq(fixAr("هذا حرف و ي في آخر الأبجدية.",0,"letters"),"هذا حرف و ي في آخر الأبجدية.","letters story keeps the letter waw");
eq(fixAr("رأى robot كبيرًا"),"رأى كبيرًا","unknown English word is removed");

// names in the letters of the story
const o=mk("",[],[]);
for(const [a,lg,g,w] of [["Mohammad Al fares","ar",0,"محمد الفارس"],["Al-Fares","ar",0,"الفارس"],["Zoé","ar",0,"زوي"],["Kiara","ar",0,""],["Kiara","ar",1,"كيارا"],["dd","ar",1,""],["ميا","ar",1,"ميا"],
 ["محمد خير","de",0,"Mohammad Khair"],["عبد الله","en",0,"Abdullah"],["الفارس","de",0,"Al-Fares"],["غزوان","de",1,""],["Anna","de",1,"Anna"]])eq(o.spell(a,lg,g),w,"spell "+a+" "+lg);
eq(o.nameFor({name:"Mia",nameAr:"Mia"},"ar"),"","a Latin name is not taken as the Arabic one");
eq(o.nameFor({name:"ليلى",nameLat:"Leyla"},"de"),"Leyla","Latin name of the profile");

// the everyday stand-in name the AI works with (right gender, never a name the parent uses)
const w=(k,lg,wiz={},ex=[])=>new Function("NAME","NAMES2","heroesExtra","wiz","SCENES","TIMES","L","cache",code+";return standIns")("",[],()=>ex,{idea:"",extra:"",...wiz},[],[],"de",{kids:[]})(k,lg);
eq(w({name:"Anna",gender:"girl"},"ar",{},[{name:"Ben",gender:"boy"},{name:"Mia",gender:"girl"}]).join(),"مريم,يوسف,زينب","stand-in names by gender");
eq(w({name:"Maryam",gender:"girl"},"ar").join(),"زينب","the stand-in is not the child's own name");
eq(w({name:"Mia",gender:"girl"},"de",{idea:"Lena und Klara kommen zu Besuch"}).join(),"Marie","the stand-in is not a friend from the idea");
const S1=["مريم","يوسف"];
eq(o.maskNames("HERO وHERO2 يلعبان",S1),"مريم ويوسف يلعبان","mask");
eq(o.unmaskNames("قالت مريمُ لـيوسف: هيا! فضحكت مريم. Maryam and Yousef bake.",S1,"ar"),"قالت HERO لـHERO2: هيا! فضحكت HERO. HERO and HERO2 bake.","unmask Arabic, also in the picture sentences");
eq(o.unmaskNames("Lenas Hund bellt. Lena lacht mit Paul. Lenasee.",["Lena","Paul"],"de"),"HEROs Hund bellt. HERO lacht mit HERO2. Lenasee.","unmask German");
eq(o.unmaskNames("Emma's dog and Leo.",["Emma","Leo"],"en"),"HERO's dog and HERO2.","unmask English");
eq(o.agreeAr("وجد آنا أرنبًا صغيرًا. فكّر آنا في الأمر وقال آنا: نعم.",["آنا"]),"وجدت آنا أرنبًا صغيرًا. فكّرت آنا في الأمر وقالت آنا: نعم.","verbs before a girl's name");
eq(o.agreeAr("بحث الأرنب حتى وجد آنا.",["آنا"]),"بحث الأرنب حتى وجد آنا.","the girl as the object stays");
eq(o.agreeAr("قال بن وفكّر بن.",["آنا"]),"قال بن وفكّر بن.","a boy stays a boy");
eq(o.genderRule({gender:"girl"},"en"),"","no gender rule in English");
eq(o.genderRule({gender:"girl"},"ar").includes("وجدت HERO"),true,"the example in the gender rule has the hero in it");
eq(/feminine/.test(o.genderRule({gender:"girl"},"ar"))&&/sie, ihr/.test(o.genderRule({gender:"girl"},"de")),true,"gender rule in Arabic and German");

{ // the child is saved as "Anna", the idea is typed in the other letters
 const h=(k,v,wiz={},N="")=>new Function("NAME","NAMES2","heroesExtra","wiz","SCENES","TIMES","L","cache",code+";return hideNames")(N,["Mia"],()=>[{name:"Mia",gender:"girl"}],{idea:"",extra:"",...wiz},[],[],"de",{kids:[]})(v,k);
 eq(h({name:"Anna"},"آنا تخبز الكعك مع ميا"),"HERO تخبز الكعك مع HERO2","Latin name, idea in Arabic letters");
 eq(h({name:"آنا"},"Anna backt mit Mia, Annas Oma hilft"),"HERO backt mit HERO2, HEROs Oma hilft","Arabic name, idea in Latin letters");
 eq(h({name:"محمد"},"Mohammed und Mohammad rennen"),"HERO und HERO rennen","every Latin spelling of an Arabic name");
 eq(h({name:"Zoey"},"زوي تطير",{storyName:"زوي"}),"HERO تطير","the name as chosen for this story");
 eq(h({name:"Anna"},"قالت: أنا أحب الكعك"),"قالت: أنا أحب الكعك","the word for 'I' is not the name آنا")}

{ // picture sentences: the hero is always "the child", other characters keep their look
 const pic=(image,cast)=>mk("Lena",[],[]).validate({title:"T",cast:cast||[],cover_image:image,pages:[{text:"HERO lacht.",image}]},1),want=(v,w,c,m)=>{const r=pic(v,c);eq(r.pages[0].img.split(", original")[0]+"|"+r.cover_img.split(", original")[0],w+"|"+w,m)};
 want("A young girl, a kind old woman and a cat in a kitchen.","the child, a kind old woman and a cat in a kitchen.",[{name:"Oma",look:"a kind old woman"}],"a young girl is the hero");
 want("The child and a girl with red hair run.","The child and a girl with red hair run.",[],"the hero is already there");
 want("one boy with blond hair and a red shirt and one old man with a white beard and a blue sweater walking","the child and one old man with a white beard and a blue sweater walking",[{name:"Opa",look:"an old man with a white beard and a blue sweater"}],"an invented look of the hero is dropped");
 want("The child with a white chef's hat bakes.","The child with a white chef's hat bakes.",[],"what the hero wears in the story stays");
 want("A little girl with red hair waves.","A little girl with red hair waves.",[{name:"Ida",look:"a little girl with red hair"}],"another character is not the hero")}

{ // learning stories: every letter is there once, in order, and its word really starts with it
 const o=mk("Lena",[],[]),norm=x=>x.toLowerCase().replace(/[أإآ]/g,"ا");
 for(const lg of ["ar","de","en"]){const all=o.LETTER_WORDS[lg].split("|").map(x=>x.split(":"));
  eq(all.filter(([l,w])=>w.split(",").some(x=>!norm(x).startsWith(norm(l)))).map(x=>x[0]).join(),"",lg+": all words start with their letter");
  for(const n of [5,8,10]){const L=o.lesson("letters",lg,n);eq(L.length+" "+L.map(x=>x.focus).join(" "),n+" "+all.map(x=>x[0]).join(" "),lg+": all letters on "+n+" pages");eq(L.every(x=>x.focusWord.split(" · ").length===x.focus.split(" ").length),true,lg+": one word per letter")}}
 eq(/^أ مثل \S+، ب مثل .*\.$/.test(o.lesson("letters","ar",5)[0].line)&&/^A wie \S+, B wie /.test(o.lesson("letters","de",5)[0].line)&&/^A is for \S+, B is for /.test(o.lesson("letters","en",5)[0].line),true,"the letters are named at the end of the page");
 eq(o.lesson("numbers","ar",5).map(x=>x.focus+x.focusWord).join(" "),"١واحد ٢اثنان ٣ثلاثة ٤أربعة ٥خمسة","numbers in Arabic");
 eq(o.lesson("adventure","ar",5),null,"no lesson in other stories");
 eq(o.letterPairs("رأت شجرة (ج) كبيرة (ح) وبطة (ب) والأرنب (أ). Ein Apfel (A) und ein Haus (B)."),"رأت شجرة كبيرة وبطة (ب) والأرنب (أ). Ein Apfel (A) und ein Haus.","a wrong letter in brackets is taken out")}
eq(["آنا","الحسن","الياس","Mia"].map(n=>mk("",[],[]).forName("قصة لـ",n)).join("|")+"|"+mk("",[],[]).forName("Eine Geschichte für","Mia"),"قصة لآنا|قصة للحسن|قصة لالياس|قصة لـ Mia|Eine Geschichte für Mia","story for ...");
eq(fixAr("سنحول هذا الفوضى إلى لعبة. في هذا اللحظة رأت هذا الولد وهذا الكعكة.",1),"سنحول هذه الفوضى إلى لعبة. في هذه اللحظة رأت هذا الولد وهذه الكعكة.","هذا before a feminine word");

{ // the words for the pictures: everybody is described once, inside the scene
 const P=rd("30-pictures.js"),X=rd("60-examples.js"),f=new Function('const OPT={shirt:{pink:["Pink"],green:["Green"]},hairC:{brown:["Brown"],black:["Black"]}};'+cut(P,"const SKIN=","const aiURL")+'const styleP=()=>"S";'+cut(X,"function scenePrompt(","/* Picture k of a story")+";return scenePrompt")();
 const g={gender:"girl",age:5,skin:"s2",hair:"long",hairC:"brown",shirt:"pink"},b={gender:"boy",age:7,skin:"s3",hair:"short",hairC:"black",shirt:"green"},n=(t,re)=>(t.match(re)||[]).length;
 const a=f({kid:g,animal:"cat"},"The child and an elderly woman with silver hair bake while the child laughs, original character designs, not resembling any famous cartoon character");
 eq([n(a,/5-year-old girl/g),n(a,/elderly woman/g),n(a,/the child/gi),n(a,/original character/gi),a.includes("while the girl laughs"),a.includes("only one girl and one woman")].join(),"1,1,0,1,true,true","girl and grandmother");
 const c=f({kid:g,kids2:[b],animal:"none"},"the child and the second child run");eq([n(c,/5-year-old girl/g),n(c,/7-year-old boy/g),c.includes("only one boy and one girl")].join(),"1,1,true","two children");
 eq(/only/.test(f({kid:g,animal:"none"},"the child plays with friends")),false,"no number of people when it is not known");
 const e=f({kid:b,animal:"dragon",companion_look:"a small turquoise dragon"},"the animal friend sleeps on the child's bed");eq(e.includes("one small turquoise dragon sleeps on the boy's bed. The boy is a 7-year-old boy with"),true,"the child's bed");
 eq(f({kid:b,animal:"none"},"A quiet lake").includes("A quiet lake, together with one 7-year-old boy"),true,"the hero is in every picture")}

// older stories, as they are shown
const old=(x)=>o.tidyStory({id:"1",title:x.title||"T",lang:x.lang,cat:x.cat,kid:{name:x.name,gender:x.gender},kids2:x.kids2,pages:[{text:x.text}]});
eq(old({lang:"ar",name:"Mohammad Al fares",text:'كان Mohammad Al fares يلعب مع سعاد. قال: "هيا" و ركض.'}).pages[0].text,"كان محمد الفارس يلعب مع سعاد. قال: «هيا» وركض.","old Arabic story: name and quotes");
eq(old({lang:"ar",name:"Mohammad Al fares",text:"x"}).kid.name,"محمد الفارس","old Arabic story: name on the cover");
eq(old({lang:"ar",name:"Anna",gender:"girl",text:"وجد Anna أرنبًا. فكّر Anna."}).pages[0].text,"وجدت آنا أرنبًا. فكّرت آنا.","old Arabic story: girl");
eq(old({lang:"ar",name:"am",text:"قال am: مرحبًا"}).pages[0].text,"قال am: مرحبًا","a name we do not know stays as the parent wrote it");
eq(old({lang:"de",name:"Anna",title:"Lumo im Wald",text:"Lumo lachte."}).pages[0].text,"Anna lachte.","old story: Anna is not Lumo");
eq(old({lang:"de",name:"Mia",text:"Lumo lachte mit Mia."}).pages[0].text,"Lumo lachte mit Mia.","a friend called Lumo stays");
eq(old({lang:"de",name:"Mia",kids2:[{name:"Ben"}],text:'HERO und HERO2: "Los!"'}).pages[0].text,"Mia und Ben: „Los!“","old story: both heroes");
eq(old({lang:"en",name:"Tom",text:'The child said "hi" and "bye".'}).pages[0].text,"Tom said “hi” and “bye”.","old English story");

const v=JSON.parse(fs.readFileSync("voices.json")),has=f=>fs.existsSync("voice/"+f),t=has("times.json")?JSON.parse(fs.readFileSync("voice/times.json")):{};
eq(v.filter(x=>!has(x.file+".mp3")||(t[x.file]||[]).length!==x.pieces.length).map(x=>x.file).join(),"","recordings of all "+v.length+" example pages");
console.log((bad?"❌":"✅")+" names and texts: "+good+" passed, "+bad+" failed");
process.exit(bad?1:0);
