import { APP_NAME } from "@/config/app";
import { saveFile } from "@/lib/file-transfer";
import { preparePdfText } from "@/lib/pdf-font";
import { finishPdfTables, setPdfFont } from "@/lib/pdf-table";
export async function exportFeaturePdf(title:string,lines:string[],fileName:string,share=false) {
  const {jsPDF}=await import("jspdf"); const doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  const pdfText=await preparePdfText(doc);
  let y=0;
  const heading = () => {
    setPdfFont(doc,"bold");doc.setFontSize(11);doc.setTextColor(35,53,75);doc.text(pdfText(APP_NAME),15,15);
    doc.setFontSize(16);
    const titleLines = doc.splitTextToSize(pdfText(title),180) as string[];
    doc.text(titleLines,15,24);y=27+titleLines.length*6;
    doc.setDrawColor(210,216,224);doc.line(15,y,195,y);y+=7;
    setPdfFont(doc,"normal");doc.setFontSize(11);doc.setTextColor(32,42,56);
  };
  heading();
  for(const line of lines) {
    const wrapped=doc.splitTextToSize(pdfText(line),180) as string[];
    for(const part of wrapped) {
      if(y>274) {doc.addPage();heading();}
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
