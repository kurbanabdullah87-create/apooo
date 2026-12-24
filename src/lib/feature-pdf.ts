import { drawDocumentHeading } from "./pdf-layout";
import { APP_NAME } from "@/config/app";
import { saveFile } from "@/lib/file-transfer";
import { preparePdfText } from "@/lib/pdf-font";
import { finishPdfTables, setPdfFont } from "@/lib/pdf-table";
export async function exportFeaturePdf(title:string,lines:string[],fileName:string,share=false) {
  const {jsPDF}=await import("jspdf"); const doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  const pdfText=await preparePdfText(doc);
  let y=0;
  const heading = () => {
    y=drawDocumentHeading(doc,{business:{name:APP_NAME},title,number:fileName.replace(/\.pdf$/i,""),
      date:new Date().toLocaleDateString("tr-TR")},pdfText);
    setPdfFont(doc,"normal");doc.setFontSize(10);doc.setTextColor("#20364a");
  };
  heading();
  for(const line of lines) {
    const wrapped=doc.splitTextToSize(pdfText(line),180) as string[];
    for(const part of wrapped) {
      if(y>271) {doc.addPage();heading();}
      doc.text(part,15,y);y+=6;
    }
    y+=2;
  }
  finishPdfTables(doc,pdfText);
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
