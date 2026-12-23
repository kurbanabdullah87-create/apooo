import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, CloudSun, Save, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeaturePage, FeatureCard, FeatureField, FeatureStatus, fieldClass } from "@/components/app/FeaturePage";
import { MediaTools } from "@/components/app/MediaTools";
import { VoiceNoteButton } from "@/components/app/VoiceNoteButton";
import { pageHead, useRecords, useSaveRecord } from "@/lib/work";
import { coordsOf } from "@/lib/geo";
import { fetchWeather } from "@/lib/weather";
import { todayISO } from "@/lib/finance";
import { weekDays, splitLines, weeklyLogSummary } from "@/lib/site-log";
import { toast } from "sonner";
import { exportFeaturePdf } from "@/lib/feature-pdf";

export const Route = createFileRoute("/_authenticated/gunluk")({
  head: () => pageHead("Şantiye günlüğü", "İşe bağlı günlük kayıtlar ve haftalık özet."),
  component: SiteLogPage,
});
function SiteLogPage() {
  const logs=useRecords("site_log"), jobs=useRecords("job"), workers=useRecords("payroll");
  const save=useSaveRecord("site_log");
  const [job,setJob]=useState(""), [date,setDate]=useState(todayISO());
  const [tasks,setTasks]=useState(""), [materials,setMaterials]=useState(""), [issues,setIssues]=useState("");
  const [team,setTeam]=useState<string[]>([]), [weather,setWeather]=useState("");
  const [selected,setSelected]=useState<string>();
  const jobRow=(jobs.data??[]).find(r=>r.id===job);
  const existing=(logs.data??[]).find(r=>r.payload.job_id===job && r.payload.date===date);
  const days=useMemo(()=>weekDays(date),[date]);
  const summary=weeklyLogSummary((logs.data??[]).map(r=>({date:String(r.payload.date??""),tasks:splitLines(String(r.payload.tasks??""))})),days);
  useEffect(()=>{
    const c=jobRow && coordsOf(jobRow.payload);
    if (!c) return;
    let active=true;
    void fetchWeather(c.lat,c.lng,String(jobRow?.payload.address??"Şantiye"))
      .then(w=>{if(active) setWeather(w.current.desc+" · "+w.current.temp+" °C");}).catch(()=>{});
    return ()=>{active=false;};
  },[jobRow]);
  function open(row:NonNullable<typeof logs.data>[number]) {
    setSelected(row.id); setJob(String(row.payload.job_id??"")); setDate(String(row.payload.date??todayISO()));
    setTasks(String(row.payload.tasks??"")); setMaterials(String(row.payload.materials??"")); setIssues(String(row.payload.issues??""));
    setWeather(String(row.payload.weather??""));
    try { const ids:unknown=JSON.parse(String(row.payload.workers??"[]")); setTeam(Array.isArray(ids)?ids.filter((x):x is string=>typeof x==="string"):[]); } catch { setTeam([]); }
  }
  function store() {
    if (!job || !date || !tasks.trim()) return void toast.error("İş, tarih ve yapılan işi girin.");
    const id=existing?.id ?? selected;
    save.mutate({id,payload:{...((logs.data??[]).find(r=>r.id===id)?.payload??{}),job_id:job,date,tasks:splitLines(tasks).join("\n"),
      materials:splitLines(materials).join("\n"),issues,workers:JSON.stringify(team),weather,title:String(jobRow?.payload.title??"Günlük")}},
      {onSuccess:setSelected});
  }
  function reset() { setSelected(undefined);setTasks("");setMaterials("");setIssues("");setTeam([]);setWeather("");setJob(""); }
  async function pdf() {
    try {
      await exportFeaturePdf("Şantiye günlüğü",["İş: "+String(jobRow?.payload.title??""),"Tarih: "+date,"Hava: "+weather,
        "Çalışanlar: "+team.map(id=>String(workers.data?.find(r=>r.id===id)?.payload.name??id)).join(", "),
        "Yapılan işler",...splitLines(tasks),"Malzemeler",...splitLines(materials),"Sorunlar: "+issues],"santiye-gunlugu.pdf",true);
    } catch {toast.error("PDF hazırlanamadı.");}
  }
  const selectedRow=(logs.data??[]).find(r=>r.id===selected);
  return <FeaturePage icon={BookOpen} title="Şantiye günlüğü" description="Günlük iş, ekip ve malzeme kayıtlarını bir arada tutun.">
    <FeatureCard title="Haftalık görünüm">
      <div className="grid grid-cols-7 gap-1">{days.map(d=><button key={d} type="button" onClick={()=>{setDate(d);setSelected(undefined);}}
        className={`rounded-lg border p-1 text-xs ${date===d?"border-primary bg-primary/10":"bg-card"}`}>
        {d.slice(8)}{(logs.data??[]).some(r=>r.payload.date===d)&&<span className="mx-auto mt-1 block size-1.5 rounded-full bg-primary"/>}</button>)}</div>
      <p className="text-sm text-muted-foreground">{summary.days} gün · {summary.records} kayıt · {summary.tasks} iş maddesi</p>
    </FeatureCard>
    <FeatureCard title="Günlük kayıt">
      <div className="grid gap-3 sm:grid-cols-2">
        <FeatureField label="İş"><select className={fieldClass} value={job} onChange={e=>{setJob(e.target.value);setSelected(undefined);setWeather("");}}>
          <option value="">İş seçin</option>{(jobs.data??[]).map(r=><option key={r.id} value={r.id}>{String(r.payload.title??r.id)}</option>)}</select></FeatureField>
        <FeatureField label="Tarih"><input className={fieldClass} type="date" value={date} onChange={e=>{setDate(e.target.value);setSelected(undefined);}}/></FeatureField>
      </div>
      <FeatureField label="Hava durumu"><input className={fieldClass} value={weather} onChange={e=>setWeather(e.target.value)} placeholder="İş konumundan alınır veya elle girilir"/></FeatureField>
      <p className="flex items-center gap-2 text-xs text-muted-foreground"><CloudSun className="size-4"/>Konumu olan işlerde hava otomatik alınır.</p>
      <fieldset><legend className="mb-2 text-sm font-medium">Çalışanlar</legend><div className="flex flex-wrap gap-2">
        {(workers.data??[]).map(r=><label key={r.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
          <input type="checkbox" checked={team.includes(r.id)} onChange={e=>setTeam(t=>e.target.checked?[...t,r.id]:t.filter(id=>id!==r.id))}/>{String(r.payload.name??r.payload.title??"Çalışan")}</label>)}
        {!workers.data?.length&&<span className="text-sm text-muted-foreground">Çalışan kaydı yok.</span>}</div></fieldset>
      <FeatureField label="Yapılan işler · her satıra bir madde"><textarea className={fieldClass} rows={4} value={tasks} onChange={e=>setTasks(e.target.value)}/></FeatureField>
      <VoiceNoteButton onText={text=>setTasks(t=>[t,text].filter(Boolean).join("\n"))}/>
      <FeatureField label="Kullanılan malzemeler"><textarea className={fieldClass} rows={2} value={materials} onChange={e=>setMaterials(e.target.value)}/></FeatureField>
      <FeatureField label="Sorun ve gecikmeler"><textarea className={fieldClass} rows={2} value={issues} onChange={e=>setIssues(e.target.value)}/></FeatureField>
      {existing && !selected && <p role="status" className="text-sm">Bu iş ve gün için kayıt var. Düzenlemek için açın.</p>}
      <div className="flex flex-wrap gap-2"><Button disabled={save.isPending||Boolean(existing&&!selected)} onClick={store}><Save/>Kaydet</Button>
        <Button variant="outline" onClick={reset}>Yeni kayıt</Button>
        <Button variant="outline" disabled={!job||!tasks.trim()} onClick={()=>void pdf()}><FileDown/>PDF / paylaş</Button></div>
      {selectedRow && <MediaTools record={selectedRow} onSave={payload=>save.mutateAsync({id:selectedRow.id,payload})}/>}
    </FeatureCard>
    <FeatureCard title="İş zaman çizelgesi">
      <FeatureStatus kind="calendar" loading={logs.isLoading} error={logs.isError} empty={!logs.data?.length}/>
      {(logs.data??[]).filter(r=>!job||r.payload.job_id===job).sort((a,b)=>String(b.payload.date).localeCompare(String(a.payload.date))).map(r=>
        <Button key={r.id} variant="ghost" className="w-full justify-start" onClick={()=>open(r)}>{String(r.payload.date)} · {String(r.payload.title??"Günlük")}</Button>)}
    </FeatureCard>
  </FeaturePage>;
}
