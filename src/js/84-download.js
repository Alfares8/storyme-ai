/* ============ Download as a real PDF ============
   Each page is drawn by the browser (so Arabic letters join correctly), turned into an
   image with html2canvas and put into an A4 PDF with jsPDF. Both libraries are free and
   load only when someone presses Download. */
const PDFT={en:{wait:"Making your PDF…",page:"Page",ok:"PDF ready 🎉",fail:"PDF failed – please try again"},
  de:{wait:"PDF wird erstellt…",page:"Seite",ok:"PDF fertig 🎉",fail:"PDF fehlgeschlagen – bitte nochmal versuchen"},
  ar:{wait:"جاري تجهيز ملف PDF…",page:"صفحة",ok:"ملف PDF جاهز 🎉",fail:"لم يكتمل ملف PDF – حاول مرة أخرى"}};
async function toDataURL(u){const b=await (await fetch(u)).blob();return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})}
// Picture of a page as an <img> with a data: URL (or the drawing if the picture is not ready).
async function pdfPic(html){
  const box=document.createElement("div");box.innerHTML=html;
  const img=box.querySelector("img"),svg=box.querySelector("svg");
  const src=img&&(img.dataset.src||img.getAttribute("src"));
  if(src){try{return `<img src="${await toDataURL(src.replace(/&amp;/g,"&"))}" style="width:100%;height:100%;object-fit:cover;border-radius:22px">`}catch(e){}}
  return svg?svg.outerHTML.replace("<svg",'<svg style="width:100%;height:100%;border-radius:22px"'):""}
async function download(s){
  if(!s)return;
  const P=PDFT[L]||PDFT.en,rtl=s.lang==="ar",tl=T[s.lang]||T.en,dir=rtl?"rtl":"ltr";
  const font=rtl?"Cairo,Nunito,sans-serif":"Nunito,Cairo,sans-serif";
  toast(P.wait);
  try{
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
  }catch(e){report("pdf","libs");toast(P.fail);return}
  const W=1123,H=794;   // A4 landscape at 96 dpi
  const stage=document.createElement("div");stage.style.cssText=`position:fixed;left:-20000px;top:0;width:${W}px;height:${H}px;z-index:-1`;document.body.append(stage);
  const sheet=(pic,body)=>`<div dir="${dir}" style="width:${W}px;height:${H}px;box-sizing:border-box;padding:42px;background:#FFF7E9;color:#2b2640;font-family:${font};display:flex;gap:36px;align-items:center;flex-direction:${rtl?"row-reverse":"row"}"><div style="flex:0 0 560px;height:560px;position:relative">${pic}</div><div style="flex:1;display:flex;flex-direction:column;gap:18px;justify-content:center">${body}</div></div>`;
  const pages=[];
  pages.push(sheet(await pdfPic(cover(s,1)),`<h1 style="font:900 46px/1.25 ${font};margin:0;text-align:center">${esc(s.title)}</h1>${s.subtitle?`<p style="font-size:22px;color:#7a6bd6;text-align:center;margin:0">${esc(s.subtitle)}</p>`:""}<p style="font-size:22px;text-align:center;margin:0">${esc(tl.by)} ${esc(s.kid?.name||"")}</p><p style="font-size:14px;text-align:center;color:#8b85a0;margin-top:30px">StoryMe AI · storyme.alfares-apps.de</p>`));
  for(let i=0;i<s.pages.length;i++){const p=s.pages[i];
    let pic=await pdfPic(pageArt0(s,p,i));
    if(p.focus)pic+=`<span style="position:absolute;top:16px;${rtl?"right":"left"}:16px;min-width:110px;padding:10px 18px;border-radius:24px;background:#fff;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,.25);font:900 70px/1.5 ${font}">${esc(p.focus)}${p.focusWord?`<small style="display:block;font-size:22px;color:#7a6bd6">${esc(p.focusWord)}</small>`:""}</span>`;
    pages.push(sheet(pic,`<p style="font-size:${p.text.length>420?22:p.text.length>260?25:28}px;line-height:1.8;margin:0;white-space:pre-line">${esc(p.text)}</p><p dir="ltr" style="font-size:14px;color:#8b85a0;margin:0;text-align:center">${i+1} / ${s.pages.length}</p>`))}
  pages.push(sheet(await pdfPic(pageArt0(s,s.pages.at(-1),s.pages.length-1)),`<h1 style="font:900 52px/1.3 ${font};margin:0;text-align:center">${esc(tl.theEnd)}</h1>${s.moral?`<p style="font-size:24px;text-align:center;margin:0">${esc(s.moral)}</p>`:""}`));
  try{
    await document.fonts.ready;
    const pdf=new window.jspdf.jsPDF({orientation:"landscape",unit:"pt",format:"a4",compress:true});
    const pw=pdf.internal.pageSize.getWidth(),ph=pdf.internal.pageSize.getHeight();
    for(let k=0;k<pages.length;k++){
      stage.innerHTML=pages[k];await new Promise(r=>setTimeout(r,30));
      const c=await html2canvas(stage.firstElementChild,{scale:1.6,backgroundColor:"#FFF7E9",useCORS:true,logging:false});
      if(k)pdf.addPage();pdf.addImage(c.toDataURL("image/jpeg",.86),"JPEG",0,0,pw,ph);
      toast(`${P.wait} ${P.page} ${k+1}/${pages.length}`)}
    const name=(s.title.replace(/[^\p{L}\p{N} _-]/gu,"").trim().replace(/\s+/g,"-")||"story")+".pdf";
    const blob=pdf.output("blob"),url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    toast(P.ok);
  }catch(e){report("pdf",e&&e.message);toast(P.fail)}
  finally{stage.remove()}
}
