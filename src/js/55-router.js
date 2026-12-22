/* ============ Router ============ */
const VIEWS=["home","explore","kids","create","library","account","admin"];
function route(){
  const sh=(location.hash.match(/^#s=([a-z0-9]{8,24})$/)||[])[1];if(sh){location.hash="#home";setTimeout(()=>openShared(sh),300);return}
  let v=(location.hash||"#home").slice(1).split("?")[0];const anchor=v==="pricing";if(!VIEWS.includes(v))v="home";
  document.querySelectorAll("[data-view]").forEach(s=>s.hidden=s.dataset.view!==v);
  document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("on",a.getAttribute("href")==="#"+v));
  render();if(anchor)setTimeout(()=>{const e=$("#pricing");if(e)e.scrollIntoView({behavior:"smooth"})},60);else window.scrollTo(0,0);
  if(/paid=1/.test(location.hash)){toast(t("paidOk"));try{history.replaceState(null,"",location.pathname+"#account")}catch(e){}setTimeout(refreshMe,2500);setTimeout(refreshMe,8000)}
}
// Holiday seasons (Islamic dates are estimates and can shift by a day)
const SEASONS=[["christmas","12-01","12-26"],["newyear","12-27","01-07"],["ramadan","2027-02-06","2027-03-08"],["eid","2027-03-09","2027-03-13"],["eid","2027-05-15","2027-05-20"],["ramadan","2028-01-26","2028-02-25"],["eid","2028-02-26","2028-03-01"],["eid","2028-05-04","2028-05-08"]];
function season(){const d=new Date(),y=d.getFullYear(),pad=n=>String(n).padStart(2,"0"),md=pad(d.getMonth()+1)+"-"+pad(d.getDate()),ymd=y+"-"+md;
  for(const [k,a,b] of SEASONS){if(a.length===5){if(a<=b?(md>=a&&md<=b):(md>=a||md<=b))return k}else if(ymd>=a&&ymd<=b)return k}return null}
function renderFest(){const k=season(),f=$("#fest");if(!k){f.hidden=true;return}const x=t("fest")[k];f.hidden=false;
  $("#festT").textContent=x[0];$("#festP").textContent=x[1];$("#festBtn").textContent=x[2];$("#festBtn").dataset.idea=x[3];
  if($("#festArt").dataset.k!==k)$("#festArt").innerHTML=stat("mascot-"+(k==="christmas"?"newyear":k),art({scene:k==="newyear"?"snow":"desert",time:"night",seed:"fest",animal:"owl",aniX:200}))}
function render(){renderFest();
  const v=(location.hash||"#home").slice(1).split("?")[0];renderPay();
  if(v==="home"||!VIEWS.includes(v)){if(!$("#heroArt img"))$("#heroArt").innerHTML=stat("hero",art({scene:"forest",time:"sunset",seed:"hero",kid:{skin:"s3",hairC:"black",hair:"curly",shirt:"yellow"},animal:"dragon",pose:"happy",kidX:150,aniX:262,aniS:1.25,style:"cartoon"}),1);const SP=["a girl with a pink hijab drawing in a flower garden with a white bunny","a boy riding a small blue dragon over a fairytale castle","a little girl with blond ponytail asleep in a cozy bed, a parent reading a picture book, an owl at the moonlit window"];
document.querySelectorAll(".stepArt").forEach((e,i)=>e.innerHTML=stat(`step${i}`,art({scene:e.dataset.s,time:i===2?"night":"day",seed:e.dataset.s,kid:[{skin:"s2",hairC:"brown",hair:"braids",shirt:"coral"},{skin:"s4",hairC:"black",hair:"short",shirt:"mint"},{skin:"s1",hairC:"blond",hair:"pony",shirt:"purple"}][i],animal:["rabbit","dragon","owl"][i],pose:i===1?"happy":""})))}
  if(v==="explore")renderExplore();
  if(v==="kids")renderKids();
  if(v==="create")renderWiz();
  if(v==="library")renderLib();
  if(v==="account")renderAccount();
  if(v==="admin")renderAdmin();
  accBtnUI();
}
