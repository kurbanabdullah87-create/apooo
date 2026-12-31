import { APP_NAME } from "@/config/app";
import { saveFile } from "@/lib/file-transfer";
const pdfText=(s:string)=>s.replace(/ı/g,"i").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
export async function exportFeaturePdf(title:string,lines:string[],fileName:string,share=false) {
  const {jsPDF}=await import("jspdf"); const doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  let y=25;
  doc.setFontSize(11);doc.text(pdfText(APP_NAME),15,14);
  doc.setFontSize(18);doc.text(pdfText(title),15,y);y+=12;doc.setFontSize(11);
  for(const line of lines) {
    const wrapped=doc.splitTextToSize(pdfText(line),180) as string[];
    for(const part of wrapped) {
      if(y>280) {doc.addPage();y=16;}
      doc.text(part,15,y);y+=6;
    }
    y+=2;
  }
  const blob=doc.output("blob");
  if(share && typeof navigator!=="undefined" && navigator.canShare) {
    const file=new File([blob],fileName,{type:"application/pdf"});
    if(navigator.canShare({files:[file]})) {
      try {await navigator.share({files:[file],title});return;}
      catch(e) {if(e instanceof Error&&e.name==="AbortError") return;throw e;}
    }
  }
  await saveFile(blob,fileName);
}
