import { useState } from "react";
import { Button } from "@/components/ui/button";
import { readXlsxRows } from "@/lib/read-xlsx";
import { useSaveRecord, type WorkRecord } from "@/lib/work";
import { downloadReportWorkbook } from "@/lib/report-export";
import { toast } from "sonner";

type Product = {name:string;unit:string;cost:number;initial_stock:number;critical_stock:number;barcode:string};
const norm=(s:string)=>s.toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("ı","i").trim();
export function stockRows(rows:string[][]):Product[] {
  const header=rows.findIndex(r=>r.some(c=>["urun","urun adi","malzeme","name"].includes(norm(c||""))));
  if(header<0) throw Error("Ürün başlığı bulunamadı.");
  const h=rows[header]!.map(c=>norm(c||""));
  const col=(r:string[],names:string[])=>r[h.findIndex(c=>names.includes(c))]||"";
  const number=(s:string)=>s.trim()?Number(s.replace(",",".")):0;
  return rows.slice(header+1).flatMap(r=>{
    const name=col(r,["urun","urun adi","malzeme","name"]).trim();
    const cost=number(col(r,["birim maliyet","maliyet","cost"])), initial=number(col(r,["baslangic stok","stok","initial stock"])), critical=number(col(r,["minimum stok","kritik stok","minimum stock"]));
    return name&&[cost,initial,critical].every(n=>Number.isFinite(n)&&n>=0&&n<=1e12)?[{name:name.slice(0,160),unit:col(r,["birim","unit"])||"adet",cost,initial_stock:initial,critical_stock:critical,barcode:col(r,["barkod","barcode"])}]:[];
  }).slice(0,100);
}
export function StockExcelTools({items}:{items:WorkRecord[]}) {
  const [preview,setPreview]=useState<Product[]>([]),[busy,setBusy]=useState(false);
  const save=useSaveRecord("inventory");
  async function read(file:File) {
    setPreview([]);
    try {const rows=stockRows(await readXlsxRows(file));if(!rows.length) throw Error("Geçerli ürün bulunamadı.");setPreview(rows);}
    catch(e){toast.error(e instanceof Error?e.message:"Excel açılamadı.");}
  }
  async function importRows(){
    setBusy(true);let done=0,skipped=0;const remaining:Product[]=[];
    const names=new Set(items.map(r=>norm(String(r.payload.name||""))));
    const codes=new Set(items.map(r=>String(r.payload.barcode||"")).filter(Boolean));
    for(const p of preview){
      if(names.has(norm(p.name))||(p.barcode&&codes.has(p.barcode))){skipped++;continue;}
      try {await save.mutateAsync({payload:{...p}});done++;names.add(norm(p.name));if(p.barcode)codes.add(p.barcode);}
      catch{remaining.push(p);}
    }
    setPreview(remaining);setBusy(false);toast.info(done+" ürün eklendi, "+skipped+" tekrar atlandı, "+remaining.length+" başarısız.");
  }
  async function exportRows(){
    await downloadReportWorkbook("Stok listesi","stok.xlsx",[
      {label:"Ürün",width:30},{label:"Birim",width:14},{label:"Birim maliyet",width:20,kind:"number"},
      {label:"Başlangıç stok",width:20,kind:"number"},{label:"Minimum stok",width:20,kind:"number"},{label:"Barkod",width:25}
    ],items.map(r=>[String(r.payload.name||""),String(r.payload.unit||"adet"),Number(r.payload.cost||0),Number(r.payload.initial_stock||0),Number(r.payload.critical_stock||0),String(r.payload.barcode||"")]));
  }
  return <details className="rounded-2xl border bg-card p-3"><summary className="cursor-pointer font-semibold">Stok Excel içe/dışa aktarma</summary>
    <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" onClick={()=>void exportRows()}>Excel indir</Button>
      <label className="inline-flex min-h-10 cursor-pointer items-center rounded-md border px-3 text-sm">Excel seç
        <input type="file" accept=".xlsx" className="sr-only" onChange={e=>{const f=e.target.files?.[0];if(f)void read(f);e.target.value="";}} /></label></div>
    {!!preview.length&&<div className="mt-3 space-y-2"><p>İlk 100 geçerli ürün önizlenir. Aynı ad veya barkod atlanır.</p>
      <ul className="max-h-48 overflow-auto text-sm">{preview.map((p,i)=><li key={i}>{p.name} · {p.initial_stock} {p.unit}</li>)}</ul>
      <Button disabled={busy} onClick={()=>void importRows()}>Ürünleri kaydet</Button><Button variant="ghost" onClick={()=>setPreview([])}>Vazgeç</Button></div>}
  </details>;
}
