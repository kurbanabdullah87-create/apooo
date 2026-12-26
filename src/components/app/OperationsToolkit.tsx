import { useState, type FormEvent } from "react";
import { useRecords, useSaveRecord, type Payload, type WorkRecord } from "@/lib/work";
import { operationSpecs, type OperationSpec } from "@/lib/operation-specs";
import { currencyTotals, fillMessage, scheduleOverlaps } from "@/lib/extended-operations";
import { todayISO } from "@/lib/finance";
import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

function format(value:number, currency:string) {
  try { return new Intl.NumberFormat("tr-TR",{style:"currency",currency}).format(value); }
  catch { return String(value) + " " + currency; }
}
function shiftRange(p:Payload) {
  const start=Date.parse(String(p.date)+"T"+String(p.start)), end=Date.parse(String(p.date)+"T"+String(p.end));
  return {start,end:end<=start?end+86400000:end};
}
function messageFor(p:Payload) {
  return fillMessage(String(p.message||""),{name:String(p.name||""),date:String(p.date||"")});
}
function RecordTool({ spec, rows }: { spec:OperationSpec; rows:WorkRecord[] }) {
  const { t }=useLanguage();
  const save=useSaveRecord("extra_item");
  const [editing,setEditing]=useState<WorkRecord|null>(null);
  const selected=rows.find(r=>r.id===editing?.id);
  const matching=rows.filter(r=>r.payload.feature===spec.id);
  async function store(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form=e.currentTarget, data=new FormData(form);
    const payload:Payload={feature:spec.id};
    for(const f of spec.fields) {
      const value=String(data.get(f.key)||"").trim();
      if (!value && !f.optional) { toast.error(t("Zorunlu alanları doldurun.")); return; }
      if (f.type==="number") {
        const n=Number(value.replace(",","."));
        if (!Number.isFinite(n)||n<0||n>1e12||(f.key==="vat"&&n>100)) { toast.error(t("Geçerli bir tutar girin.")); return; }
        payload[f.key]=n;
      } else payload[f.key]=value;
    }
    if (spec.id==="leave" && String(payload.end_date)<String(payload.date)) { toast.error(t("Bitiş başlangıçtan önce olamaz.")); return; }
    if (spec.id==="loan" && String(payload.due)<String(payload.date)) { toast.error(t("İade tarihi geçersiz.")); return; }
    if (spec.id==="shift") {
      const range=shiftRange(payload);
      if (range.start===range.end || matching.some(r=>r.id!==editing?.id && r.payload.name===payload.name && scheduleOverlaps(range,shiftRange(r.payload)))) {
        toast.error(t("Bu çalışanın vardiyası çakışıyor.")); return;
      }
    }
    try { await save.mutateAsync({...(editing?{id:editing.id}:{}),payload}); form.reset(); setEditing(null); } catch { /* Kayıt bildirimi gösterildi. */ }
  }
  async function status(row:WorkRecord, value:string) {
    try { await save.mutateAsync({id:row.id,payload:{...row.payload,status:value}}); } catch { /* Mutation reports the error. */ }
  }
  const totals=spec.id==="asset"?currencyTotals(matching.map(r=>({currency:String(r.payload.currency),amount:Number(r.payload.amount),direction:String(r.payload.direction)}))):null;
  return <details className="rounded-2xl border bg-card p-4">
    <summary className="cursor-pointer font-semibold">{t(spec.title)}</summary>
    {totals && <div className="mt-3 flex flex-wrap gap-2">{Object.entries(totals).map(([c,n])=><span key={c} className="rounded-xl bg-muted px-3 py-2">{c} · {format(n,c)}</span>)}</div>}
    {spec.id==="shift" && <div className="mt-3 grid grid-cols-3 gap-1 sm:grid-cols-7">{Array.from({length:7},(_,i)=>{
      const day=new Date(); day.setDate(day.getDate()+i);
      const date=[day.getFullYear(),String(day.getMonth()+1).padStart(2,"0"),String(day.getDate()).padStart(2,"0")].join("-");
      return <div key={date} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const r=matching.find(x=>x.id===e.dataTransfer.getData("text/plain"));if(!r)return;
        const p={...r.payload,date}; const range=shiftRange(p);
        if(matching.some(x=>x.id!==r.id&&x.payload.name===p.name&&scheduleOverlaps(range,shiftRange(x.payload)))){toast.error(t("Bu çalışanın vardiyası çakışıyor."));return;}
        void save.mutateAsync({id:r.id,payload:p}).catch(()=>{});
      }} className="min-h-12 rounded-lg border p-1 text-center text-xs">{date.slice(5)}</div>;
    })}</div>}
    <form key={selected?.id||"new"} onSubmit={store} className="mt-4 grid gap-3 sm:grid-cols-2">
      {spec.fields.map(f=><label key={f.key} className="grid gap-1 text-sm">{t(f.label)}
        {f.type==="select"?<select name={f.key} defaultValue={String(selected?.payload[f.key]??f.options?.[0]?.[0]??"")} className="h-10 rounded-md border bg-background px-3">{f.options?.map(([v,l])=><option key={v} value={v}>{t(l)}</option>)}</select>
        :f.type==="textarea"?<textarea name={f.key} required={!f.optional} defaultValue={String(selected?.payload[f.key]??"")} maxLength={2000} className="rounded-md border bg-background p-2"/>
        :<Input name={f.key} type={f.type} min={f.type==="number"?0:undefined} step={f.type==="number"?"any":undefined} required={!f.optional} maxLength={160} defaultValue={String(selected?.payload[f.key]??(f.type==="date"?todayISO():""))}/>}
      </label>)}
      <div className="flex gap-2"><Button type="submit" disabled={save.isPending}>{editing?t("Güncelle"):t("Ekle")}</Button>
        {editing&&<Button type="button" variant="outline" onClick={()=>setEditing(null)}>{t("Vazgeç")}</Button>}</div>
    </form>
    <div className="mt-4 space-y-2">{matching.map(r=><article key={r.id} draggable={spec.id==="shift"} onDragStart={e=>e.dataTransfer.setData("text/plain",r.id)} className="space-y-2 rounded-xl border p-3">
      <strong>{String(r.payload.name)}</strong>
      <p className="break-words text-sm text-muted-foreground">{spec.fields.filter(f=>f.key!=="name"&&f.key!=="message"&&r.payload[f.key]!==""&&r.payload[f.key]!=null).map(f=>f.type==="select"?t(f.options?.find(([v])=>v===r.payload[f.key])?.[1]||String(r.payload[f.key])):String(r.payload[f.key])).join(" · ")}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={()=>setEditing(r)}>{t("Düzenle")}</Button>
        {spec.id==="cheque"&&r.payload.status!=="paid"&&<Button size="sm" onClick={()=>void status(r,"paid")}>{t("Kapat")}</Button>}
        {spec.id==="loan"&&r.payload.status!=="returned"&&<Button size="sm" onClick={()=>void status(r,"returned")}>{t("İade alındı")}</Button>}
        {spec.id==="leave"&&r.payload.status==="pending"&&<><Button size="sm" onClick={()=>void status(r,"approved")}>{t("Onayla")}</Button><Button size="sm" variant="outline" onClick={()=>void status(r,"rejected")}>{t("Reddet")}</Button></>}
        {(spec.id==="birthday"||spec.id==="away")&&<><p className="w-full whitespace-pre-wrap text-sm">{messageFor(r.payload)}</p>
          <Button size="sm" variant="outline" onClick={()=>void navigator.clipboard.writeText(messageFor(r.payload)).then(()=>toast.success(t("Kopyalandı."))).catch(()=>toast.error(t("Metin kopyalanamadı.")))}>{t("Mesajı kopyala")}</Button></>}
        {spec.id==="invoice"&&<Button size="sm" variant="outline" onClick={()=>{const q=Number(r.payload.quantity),price=Number(r.payload.price),vat=Number(r.payload.vat),c=String(r.payload.currency);
          void import("@/lib/feature-pdf").then(({exportFeaturePdf})=>exportFeaturePdf("Fatura taslağı",["Belge: "+r.payload.name,"Müşteri: "+r.payload.customer,"Kalem: "+r.payload.item,"Miktar: "+q,"Birim fiyat: "+format(price,c),"KDV %: "+vat,"Toplam: "+format(q*price*(1+vat/100),c),"Tarih: "+r.payload.date,String(r.payload.note||""),"Bu belge resmi e-Arşiv faturası değildir."],"fatura-taslagi.pdf")).catch(()=>toast.error(t("PDF oluşturulamadı.")));
        }}>{t("PDF")}</Button>}
      </div>
    </article>)}</div>
  </details>;
}
export function OperationsToolkit({ group }:{group:OperationSpec["group"]}) {
  const rows=useRecords("extra_item");
  if(rows.isLoading) return <p>Yükleniyor</p>;
  if(rows.isError) return <p role="alert">Ek kayıtlar yüklenemedi.</p>;
  return <section className="space-y-3">{operationSpecs.filter(s=>s.group===group).map(s=><RecordTool key={s.id} spec={s} rows={rows.data||[]}/>)}</section>;
}
