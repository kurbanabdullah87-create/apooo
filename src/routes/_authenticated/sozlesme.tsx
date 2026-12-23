import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FileText, FileDown, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeaturePage, FeatureCard, FeatureField, FeatureStatus, fieldClass } from "@/components/app/FeaturePage";
import { pageHead, useRecords, useSaveRecord } from "@/lib/work";
import { useCustomers } from "@/lib/data";
import { todayISO } from "@/lib/finance";
import { CONTRACT_TEMPLATES, fillContractTemplate, type ContractTemplate } from "@/lib/contract-templates";
import { exportFeaturePdf } from "@/lib/feature-pdf";
import { toast } from "sonner";
export const Route=createFileRoute("/_authenticated/sozlesme")({
  head:()=>pageHead("Sözleşme taslakları","Düzenlenebilir iş belgeleri ve PDF taslakları."),
  component:ContractDraftPage,
});
function ContractDraftPage() {
  const drafts=useRecords("contract_draft"), jobs=useRecords("job"), customers=useCustomers(), save=useSaveRecord("contract_draft");
  const [id,setId]=useState<string>(), [template,setTemplate]=useState<ContractTemplate>("hizmet");
  const [customer,setCustomer]=useState(""), [job,setJob]=useState(""), [amount,setAmount]=useState("");
  const [date,setDate]=useState(todayISO()), [duration,setDuration]=useState(""), [body,setBody]=useState("");
  function fill() {
    const fields={"müşteri":customers.data?.find(c=>c.id===customer)?.name??"","iş":String(jobs.data?.find(j=>j.id===job)?.payload.title??""),
      "tutar":amount,"tarih":date,"süre":duration};
    setBody(fillContractTemplate(CONTRACT_TEMPLATES[template].body,fields));
  }
  function store() {
    if(!body.trim()) return void toast.error("Belge metnini girin.");
    save.mutate({id,payload:{title:CONTRACT_TEMPLATES[template].label,template,customer_id:customer,job_id:job,
      amount,date,duration,body,status:"Taslak"}},{onSuccess:setId});
  }
  function open(row:NonNullable<typeof drafts.data>[number]) {
    const p=row.payload, key=String(p.template??"hizmet");
    setId(row.id);setTemplate(key in CONTRACT_TEMPLATES?key as ContractTemplate:"hizmet");
    setCustomer(String(p.customer_id??""));setJob(String(p.job_id??""));setAmount(String(p.amount??""));
    setDate(String(p.date??todayISO()));setDuration(String(p.duration??""));setBody(String(p.body??""));
  }
  async function pdf() {
    try {await exportFeaturePdf(CONTRACT_TEMPLATES[template].label,body.split("\n"),"sozlesme-taslagi.pdf",true);}
    catch {toast.error("PDF hazırlanamadı.");}
  }
  return <FeaturePage icon={FileText} title="Sözleşme taslakları" description="Şablonu doldurun, metni düzenleyin ve PDF oluşturun.">
    <FeatureCard title="Belge bilgileri"><div className="grid gap-3 sm:grid-cols-2">
      <FeatureField label="Şablon"><select className={fieldClass} value={template} onChange={e=>setTemplate(e.target.value as ContractTemplate)}>
        {Object.entries(CONTRACT_TEMPLATES).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></FeatureField>
      <FeatureField label="Müşteri"><select className={fieldClass} value={customer} onChange={e=>setCustomer(e.target.value)}><option value="">Seçin</option>
        {(customers.data??[]).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></FeatureField>
      <FeatureField label="İş"><select className={fieldClass} value={job} onChange={e=>setJob(e.target.value)}><option value="">Seçin</option>
        {(jobs.data??[]).map(j=><option key={j.id} value={j.id}>{String(j.payload.title??j.id)}</option>)}</select></FeatureField>
      {([[ "Tutar",amount,setAmount],["Tarih",date,setDate],["Süre",duration,setDuration]] as [string,string,(v:string)=>void][]).map(([l,v,set])=>
        <FeatureField key={l} label={l}><input className={fieldClass} type={l==="Tarih"?"date":"text"} value={v} onChange={e=>set(e.target.value)}/></FeatureField>)}
    </div><Button variant="outline" onClick={fill}>Şablonu metne uygula</Button></FeatureCard>
    <FeatureCard title="Belge metni"><textarea aria-label="Belge metni" className={fieldClass+" min-h-64"} value={body} onChange={e=>setBody(e.target.value)}/>
      <p className="text-xs text-muted-foreground">Bilgi amaçlıdır, hukuki danışmanlık değildir.</p>
      <div className="flex flex-wrap gap-2"><Button disabled={!body.trim()||save.isPending} onClick={store}><Save/>Taslak kaydet</Button>
        <Button variant="outline" disabled={!body.trim()} onClick={()=>void pdf()}><FileDown/>PDF / paylaş</Button></div>
    </FeatureCard>
    <FeatureCard title="Kayıtlı taslaklar"><FeatureStatus loading={drafts.isLoading} error={drafts.isError} empty={!drafts.data?.length}/>
      {(drafts.data??[]).map(r=><Button key={r.id} variant="ghost" className="w-full justify-start" onClick={()=>open(r)}>{String(r.payload.title??"Taslak")}</Button>)}
    </FeatureCard>
  </FeaturePage>;
}
