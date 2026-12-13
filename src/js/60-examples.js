/* ============ Example stories ============ */
const EX=[
{id:"ex1",example:1,lang:"ar",title:"لينا والقمر الصغير",subtitle:"مغامرة قبل النوم",cat:"bedtime",style:"anime",animal:"owl",kid:{name:"لينا",age:5,gender:"girl",skin:"s2",hairC:"black",hair:"scarf",shirt:"coral"},cover_img:"the child in her cozy bedroom at night looking at a small sad crescent moon through the window, with a friendly owl",pages:[
{img:"the child at her bedroom window at night, looking at a small sad crescent moon",text:"في ليلة هادئة، نظرت لينا من نافذتها ورأت القمر الصغير حزينًا.",scene:"bedroom",time:"night"},
{img:"a friendly brown owl landing on the windowsill and talking to the child, moonlight",text:"طارت إليها بومة لطيفة وقالت: القمر فقد نجومه، هل تساعدينه؟",scene:"bedroom",time:"night",pose:"happy"},
{img:"the child and the owl walking through a magical night forest collecting glowing stars",text:"مشت لينا مع البومة في الغابة، وجمعتا النجوم اللامعة بين الأشجار.",scene:"forest",time:"night"},
{img:"the child on a hilltop lifting glowing stars into the night sky, the moon smiling",text:"رفعت لينا النجوم عاليًا، فعادت تلمع في السماء، وابتسم القمر.",scene:"mountains",time:"night",pose:"happy"},
{img:"the child tucked into bed smiling, the bright moon outside the window",text:"عادت لينا إلى سريرها وهمست: تصبح على خير يا قمر. النهاية.",scene:"bedroom",time:"night"}]},
{id:"ex2",example:1,lang:"de",title:"Ben und der blaue Drache",subtitle:"Ein Abenteuer über Mut",cat:"adventure",style:"water",animal:"dragon",kid:{name:"Ben",age:6,gender:"boy",skin:"s1",hairC:"blond",hair:"short",shirt:"blue"},cover_img:"the child and a small blue dragon flying over mountains at sunset",pages:[
{img:"the child in a sunny garden discovering a sparkling glittering trail leading into a magical forest",text:"Ben fand im Garten eine glitzernde Spur. Sie führte direkt in den Zauberwald.",scene:"garden",time:"day"},
{img:"a small blue dragon sitting sadly between tall trees in a magical forest, the child approaching kindly",text:"Zwischen den Bäumen saß ein kleiner blauer Drache und weinte leise.",scene:"forest",time:"day"},
{img:"the child holding the little dragon's paw on a mountain meadow, encouraging it",text:"„Ich traue mich nicht zu fliegen“, sagte der Drache. Ben nahm seine Pfote.",scene:"mountains",time:"day"},
{img:"the little blue dragon flying happily over the mountains at sunset, the child cheering",text:"„Wir versuchen es zusammen!“ Und hopp – der Drache flog über die Berge.",scene:"mountains",time:"sunset",pose:"happy"},
{img:"the child and the dragon sitting together in front of a fairytale castle at sunset",text:"Seitdem wissen beide: Mut wächst, wenn man nicht allein ist. Ende.",scene:"castle",time:"sunset",pose:"happy"}]},
{id:"ex3",example:1,lang:"en",title:"Yusuf Under the Sea",subtitle:"A story about sharing",cat:"sea",style:"anime",animal:"turtle",kid:{name:"Yusuf",age:7,gender:"boy",skin:"s4",hairC:"black",hair:"curly",shirt:"yellow"},cover_img:"the child swimming underwater with a small sea turtle among colorful fish",pages:[
{img:"the child on a sunny beach meeting a tiny sea turtle",text:"Yusuf loved the sea. One morning he met a tiny turtle on the beach.",scene:"sea",time:"day"},
{img:"the child and the turtle diving into the clear blue sea",text:"\"Come and see my home!\" said the turtle, and they dived into the blue.",scene:"underwater",time:"day",pose:"happy"},
{img:"sad colorful fish around a giant closed sea shell hiding shiny pearls",text:"The fish were sad. A big shell was hiding all the shiny pearls.",scene:"underwater",time:"day"},
{img:"the giant shell opening and sharing shiny pearls with happy fish, the child smiling",text:"Yusuf asked kindly, and the shell shared its pearls with everyone.",scene:"underwater",time:"day",pose:"happy"},
{img:"the child on the beach at sunset smiling, the turtle waving goodbye",text:"Back on the sand, Yusuf smiled. Sharing makes everyone shine. The end.",scene:"sea",time:"sunset"}]}];
function avatar(k,fb){if(!k)return fb;const look=[k.age,k.gender,k.skin,k.hairC,k.hair,k.shirt,k.animal].join("|");
  return aimg(`${S3D}. Portrait of ${heroDesc(k)}, smiling happily, upper body, soft pastel magical background${k.animal&&k.animal!=="none"?`, hugging ${ANI[k.animal]}`:""}`,hash(look)%99999,fb,512,512)}
function sSeed(s){return hash((s.seed||s.id))%99999}
function picPrompt(s,txt){return `${S3D}. Wide shot, full body. Scene: ${txt}. The child is ${heroDesc(s.kid)}, a normal human child.${s.animal&&s.animal!=="none"?` Exactly one animal friend, separate from the child: ${ANI[s.animal]||s.animal}${s.companion_look?" ("+s.companion_look+")":""}.`:""}`}
function cover(s,live){const fb=art({scene:s.pages[0].scene,time:s.pages[0].time,seed:s.id+"c",kid:s.kid,animal:s.animal,style:"cartoon",pose:"happy"});return s.example?stat(`${s.id}-cover`,fb):s.cover_img||s.pages[0].img?aimg(picPrompt(s,s.cover_img||s.pages[0].img),sSeed(s),fb,0,0,s.tk):fb}
function renderExplore(){
  $("#exGrid").innerHTML=EX.map(s=>`<div class="card book">${cover(s)}<div><span class="badge">${t("example")}</span><span class="badge">${esc(o("cat",s.cat))}</span><span class="badge">${s.lang.toUpperCase()}</span><span class="badge">${s.kid.age}+</span></div><h3 dir="${s.lang==="ar"?"rtl":"ltr"}" lang="${s.lang}">${esc(s.title)}</h3><p class="muted" dir="${s.lang==="ar"?"rtl":"ltr"}" lang="${s.lang}">${esc(s.subtitle)}</p><div class="acts"><button data-read="${s.id}">${t("read")}</button></div></div>`).join("");
}
