/* ============ Download as a real PDF ============
   Each page is drawn by the browser (so Arabic letters join correctly), turned into an
   image with html2canvas and put into an A4 PDF with jsPDF. Both libraries are free and
   load only when someone presses Download. */
const PDFT={en:{wait:"Making your PDF…",page:"Page",ok:"PDF ready 🎉",fail:"PDF failed – please try again",save:"⬇️ Save PDF",open:"👁 Open PDF",share:"📤 Share / Save to Files",close:"Close",hint:"Tip: on iPhone tap “Share / Save to Files”, then “Save to Files”."},
  de:{wait:"PDF wird erstellt…",page:"Seite",ok:"PDF fertig 🎉",fail:"PDF fehlgeschlagen – bitte nochmal versuchen",save:"⬇️ PDF speichern",open:"👁 PDF öffnen",share:"📤 Teilen / In Dateien sichern",close:"Schließen",hint:"Tipp: Auf dem iPhone „Teilen / In Dateien sichern“ tippen, dann „In Dateien sichern“."},
  ar:{wait:"جاري تجهيز ملف PDF…",page:"صفحة",ok:"ملف PDF جاهز 🎉",fail:"لم يكتمل ملف PDF – حاول مرة أخرى",save:"⬇️ حفظ الملف",open:"👁 فتح الملف",share:"📤 مشاركة / حفظ في الملفات",close:"إغلاق",hint:"على الآيفون: اضغط «مشاركة / حفظ في الملفات» ثم «حفظ في الملفات»."}};
// The finished PDF is offered with buttons: the tap itself saves it (phones block files that save themselves after a wait).
function pdfSheet(blob,name,P){
  const url=URL.createObjectURL(blob),file=(()=>{try{return new File([blob],name,{type:"application/pdf"})}catch(e){return null}})();
  const canShare=!!(file&&navigator.canShare&&navigator.canShare({files:[file]}));
  let el=$("#pdfSheet");if(el)el.remove();el=document.createElement("div");el.id="pdfSheet";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");
  el.style.cssText="position:fixed;inset:0;z-index:70;background:rgba(20,16,32,.55);display:grid;place-items:end center;padding:12px";
  el.dir=L==="ar"?"rtl":"ltr";
  el.innerHTML=`<div style="background:#fff;color:#2b2640;border-radius:22px;max-width:460px;width:100%;padding:20px;display:grid;gap:10px;box-shadow:0 10px 40px rgba(0,0,0,.3)">
    <b style="font-size:19px">📄 ${esc(P.ok)}</b><small style="color:#6b6585;word-break:break-all">${esc(name)}</small>
    ${canShare?`<button class="btn" data-x="share">${P.share}</button>`:""}
    <a class="btn${canShare?" alt":""}" data-x="save" href="${url}" download="${esc(name)}" style="text-align:center">${P.save}</a>
    <a class="btn alt" data-x="open" href="${url}" target="_blank" rel="noopener" style="text-align:center">${P.open}</a>
    ${/iPhone|iPad/.test(navigator.userAgent)?`<small style="color:#6b6585">${P.hint}</small>`:""}
    <button class="btn ghost" data-x="close" style="color:#2b2640;border-color:#cfc8ee">${P.close}</button></div>`;
  document.body.append(el);
  const done=()=>{el.remove();setTimeout(()=>URL.revokeObjectURL(url),120000)};
  el.addEventListener("click",async e=>{const b=e.target.closest("[data-x]");if(e.target===el)return done();if(!b)return;
    if(b.dataset.x==="share"){e.preventDefault();try{await navigator.share({files:[file],title:name})}catch(err){if(err&&err.name!=="AbortError")report("pdf","share "+err.name)}}
    else if(b.dataset.x==="close")done();
    else setTimeout(done,1500)});
  (el.querySelector("[data-x=share]")||el.querySelector("[data-x=save]")).focus();
}
async function toDataURL(u){
  // an older copy in the browser may be unreadable: then the picture is asked for once more under a new address
  const res=await fetch(u).catch(()=>fetch(u+"&c=1"));if(!res.ok)throw new Error("picture "+res.status);const b=await res.blob();return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})}
// Picture of a page as an <img> with a data: URL (or the drawing if the picture is not ready).
async function pdfPic(html){
  const box=document.createElement("div");box.innerHTML=html;
  const img=box.querySelector("img"),svg=box.querySelector("svg");
  const src=img&&(img.dataset.src||img.getAttribute("src"));
  for(const u of [src,img&&img.dataset.alt])if(u){try{return `<img src="${await toDataURL(u.replace(/&amp;/g,"&"))}" style="width:100%;height:100%;object-fit:cover;border-radius:22px">`}catch(e){}}
  return svg?svg.outerHTML.replace("<svg",'<svg style="width:100%;height:100%;border-radius:22px"'):""}
let PDF_LIBS=null;
function pdfLibs(){if(window.html2canvas&&window.jspdf)return Promise.resolve();return PDF_LIBS=PDF_LIBS||Promise.all([loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"),loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js")]).catch(e=>{PDF_LIBS=null;throw e})}
async function download(s){
  if(!s)return;
  const P=PDFT[L]||PDFT.en,rtl=s.lang==="ar",tl=T[s.lang]||T.en,dir=rtl?"rtl":"ltr";
  const font=rtl?"Cairo,Nunito,sans-serif":"Nunito,Cairo,sans-serif";
  toast(P.wait);
  try{
    await pdfLibs();
  }catch(e){report("pdf","libs");toast(P.fail);return}
  const W=1123,H=794;   // A4 landscape at 96 dpi
  // Pages are drawn inside a small empty frame: html2canvas then copies only that page, not the whole site (much faster).
  const fr=document.createElement("iframe");fr.setAttribute("aria-hidden","true");fr.tabIndex=-1;fr.style.cssText=`position:fixed;left:-20000px;top:0;width:${W}px;height:${H}px;border:0;z-index:-1`;document.body.append(fr);
  const fd=fr.contentDocument;fd.open();fd.write(`<!DOCTYPE html><html><head><meta charset="utf-8">${[...document.querySelectorAll('link[rel="stylesheet"],style')].map(x=>x.outerHTML).join("")}</head><body style="margin:0;background:#FFF7E9"><div id="st"></div></body></html>`);fd.close();
  const stage=fd.getElementById("st");
  const top=`<div dir="ltr" style="position:absolute;top:26px;left:42px;right:42px;display:flex;justify-content:space-between;align-items:center;flex-direction:${rtl?"row-reverse":"row"};font:900 22px/1 Nunito,sans-serif;color:#2b2640"><div style="display:flex;align-items:center;gap:9px">${brandLogo(34)}</div><div style="font-size:18px;font-weight:700;color:#7a6bd6">${SITE_HOST}</div></div>`;
  const sheet=(pic,body)=>`<div dir="${dir}" style="width:${W}px;height:${H}px;position:relative;box-sizing:border-box;padding:42px;background:#FFF7E9;color:#2b2640;font-family:${font};display:flex;gap:36px;align-items:center;flex-direction:${rtl?"row-reverse":"row"}">${top}<div style="flex:0 0 560px;height:560px;position:relative">${pic}</div><div style="flex:1;display:flex;flex-direction:column;gap:18px;justify-content:center">${body}</div></div>`;
  const pics=await Promise.all([pdfPic(cover(s,1)),...s.pages.map((p,i)=>pdfPic(pageArt0(s,p,i)))]);
  const pages=[];
  pages.push(sheet(pics[0],`<h1 style="font:900 46px/1.25 ${font};margin:0;text-align:center">${esc(s.title)}</h1>${s.subtitle?`<p style="font-size:22px;color:#7a6bd6;text-align:center;margin:0">${esc(s.subtitle)}</p>`:""}<p style="font-size:22px;text-align:center;margin:0">${esc(forName(tl.by,s.kid?.name))}</p>`));
  for(let i=0;i<s.pages.length;i++){const p=s.pages[i];
    let pic=pics[i+1];
    if(p.focus)pic+=`<span style="position:absolute;top:16px;${rtl?"right":"left"}:16px;min-width:110px;padding:10px 18px;border-radius:24px;background:#fff;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,.25);font:900 ${p.focus.length>3?44:70}px/1.5 ${font};max-width:70%">${esc(p.focus)}${p.focusWord?`<small style="display:block;font-size:22px;color:#7a6bd6">${esc(p.focusWord)}</small>`:""}</span>`;
    pages.push(sheet(pic,`<p style="font-size:${p.text.length>420?22:p.text.length>260?25:28}px;line-height:1.8;margin:0;white-space:pre-line">${esc(p.text)}</p><p dir="ltr" style="font-size:14px;color:#8b85a0;margin:0;text-align:center">${i+1} / ${s.pages.length}</p>`))}
  pages.push(sheet(pics.at(-1),`<h1 style="font:900 52px/1.3 ${font};margin:0;text-align:center">${esc(tl.theEnd)}</h1>${s.moral?`<p style="font-size:24px;text-align:center;margin:0">${esc(s.moral)}</p>`:""}`));
  try{
    await document.fonts.ready;
    await new Promise(r=>{const l=[...fd.querySelectorAll('link[rel="stylesheet"]')];let n=l.length;if(!n)return r();const d=()=>{if(--n<=0)r()};l.forEach(x=>x.sheet?d():(x.onload=d,x.onerror=d));setTimeout(r,3000)});
    if(fd.fonts){fd.fonts.load(`900 40px ${font}`).catch(()=>{});await fd.fonts.ready}
    const pdf=new window.jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"a4",compress:true});
    const pw=pdf.internal.pageSize.getWidth(),ph=pdf.internal.pageSize.getHeight();
    for(let k=0;k<pages.length;k++){
      stage.innerHTML=pages[k];await Promise.all([...stage.querySelectorAll("img")].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})));
      const c=await html2canvas(stage.firstElementChild,{scale:1.25,backgroundColor:"#FFF7E9",useCORS:true,logging:false});
      if(k)pdf.addPage();pdf.addImage(c.toDataURL("image/jpeg",.82),"JPEG",0,0,pw,ph,undefined,"FAST");
      toast(`${P.wait} ${P.page} ${k+1}/${pages.length}`)}
    const name=(s.title.replace(/[^\p{L}\p{N} _-]/gu,"").trim().replace(/\s+/g,"-")||"story")+".pdf";
    pdfSheet(pdf.output("blob"),name,P);
  }catch(e){report("pdf",e&&e.message);toast(P.fail)}
  finally{fr.remove()}
}
