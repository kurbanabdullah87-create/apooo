import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Columns3, GripVertical, Plus, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeaturePage, FeatureCard, FeatureField, FeatureStatus, fieldClass } from "@/components/app/FeaturePage";
import { pageHead, useRecords, useSaveRecord, type WorkRecord } from "@/lib/work";
import { todayISO } from "@/lib/finance";
import { weekDays, splitLines } from "@/lib/site-log";
import { betweenPositions, isOverdue, needsRebalance, rebalancePositions, TASK_STATUSES, type TaskStatus } from "@/lib/plan-task";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/gorevler")({
  head: () => pageHead("Görev panosu", "Haftalık görevler ve iş planı."),
  component: PlanPage,
});
type Task = { id:string; title:string; status:TaskStatus; position:number; assignee:string; priority:string; due:string; job:string; checks:{text:string;done:boolean}[]; row:WorkRecord };
function fromRow(row:WorkRecord):Task {
  const p=row.payload; let checks:Task["checks"]=[];
  try { const v:unknown=JSON.parse(String(p.checklist??"[]")); if(Array.isArray(v)) checks=v.filter(x=>x&&typeof x.text==="string").map(x=>({text:x.text,done:x.done===true})); } catch { /* Eski kayıt */ }
  return {id:row.id,title:String(p.title??""),status:TASK_STATUSES.includes(p.status as TaskStatus)?p.status as TaskStatus:"Bekliyor",
    position:Number(p.position??0),assignee:String(p.assignee??""),priority:String(p.priority??"Normal"),due:String(p.due??""),job:String(p.job_id??""),checks,row};
}
function PlanPage() {
  const records=useRecords("plan_task"), jobs=useRecords("job"), save=useSaveRecord("plan_task");
  const [title,setTitle]=useState(""), [job,setJob]=useState(""), [assignee,setAssignee]=useState("");
  const [priority,setPriority]=useState("Normal"), [due,setDue]=useState(""), [checklist,setChecklist]=useState("");
  const [day,setDay]=useState(todayISO()), [view,setView]=useState<"board"|"week">("board");
  const [filter,setFilter]=useState(""), [drag,setDrag]=useState<string|null>(null);
  const [changes,setChanges]=useState<Record<string,Partial<Task>>>({});
  const tasks=(records.data??[]).map(fromRow).map(t=>({...t,...changes[t.id]})).sort((a,b)=>a.position-b.position);
  const filtered=tasks.filter(t=>!filter||[t.title,t.assignee,t.priority,String(jobs.data?.find(j=>j.id===t.job)?.payload.title??"")].some(s=>s.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr"))));
  const overdue=tasks.filter(t=>isOverdue(t.due,t.status,todayISO()));
  function update(task:Task, patch:Partial<Task>) {
    const next={...task,...patch};
    setChanges(c=>({...c,[task.id]:patch}));
    save.mutate({id:task.id,payload:{...task.row.payload,status:next.status,position:next.position,due:next.due,checklist:JSON.stringify(next.checks)}},
      {onSuccess:()=>setChanges(c=>{const n={...c};delete n[task.id];return n;}),onError:()=>setChanges(c=>{const n={...c};delete n[task.id];return n;})});
  }
  function add() {
    if (!title.trim()) return;
    save.mutate({payload:{title:title.trim(),job_id:job,assignee:assignee.trim(),priority,due,status:"Bekliyor",
      position:betweenPositions(tasks.filter(t=>t.status==="Bekliyor").at(-1)?.position),
      checklist:JSON.stringify(splitLines(checklist).map(text=>({text,done:false})))}},
      {onSuccess:()=>{setTitle("");setChecklist("");setDue("");}});
  }
  async function drop(target:Element|null) {
    const task=tasks.find(t=>t.id===drag); setDrag(null);
    if (!task||!target) return;
    const status=target.getAttribute("data-status") as TaskStatus|null;
    const day=target.getAttribute("data-day");
    if(day) { update(task,{due:day}); return; }
    if (!status||!TASK_STATUSES.includes(status)) return;
    const siblings=tasks.filter(t=>t.id!==task.id&&t.status===status);
    const index=siblings.findIndex(t=>t.id===target.getAttribute("data-task"));
    const pos=index<0?siblings.length:index;
    if(pos>0&&pos<siblings.length&&needsRebalance([siblings[pos-1]!.position,siblings[pos]!.position])) {
      const ordered=[...siblings];ordered.splice(pos,0,{...task,status});
      const positions=rebalancePositions(ordered.length);
      setChanges(c=>({...c,...Object.fromEntries(ordered.map((t,i)=>[t.id,{status,position:positions[i]!}]))}));
      try {
        for(let i=0;i<ordered.length;i++) {
          const t=ordered[i]!;
          await save.mutateAsync({id:t.id,payload:{...t.row.payload,status,position:positions[i]!}});
        }
      } catch { /* Kayıt hatası ortak kaydetme işlemi tarafından gösterilir. */ }
      finally {setChanges(c=>{const n={...c};ordered.forEach(t=>delete n[t.id]);return n;});}
      return;
    }
    update(task,{status,position:betweenPositions(siblings[pos-1]?.position,siblings[pos]?.position)});
  }
  function card(t:Task) {
    return <article key={t.id} data-task={t.id} data-status={t.status} className="space-y-2 rounded-xl border bg-card p-3">
      <div className="flex items-start gap-2"><button type="button" aria-label="Taşımak için sürükleyin" className="touch-none cursor-grab text-muted-foreground"
        onPointerDown={e=>{setDrag(t.id);e.currentTarget.setPointerCapture(e.pointerId);}}
        onPointerUp={e=>void drop(document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-task], [data-day], [data-status]")??null)}
        onPointerCancel={()=>setDrag(null)}><GripVertical className="size-4"/></button>
        <strong className="min-w-0 flex-1 break-words">{t.title}</strong></div>
      <p className="text-xs text-muted-foreground">{t.priority} · {t.assignee||"Atanmamış"}{t.due&&` · ${t.due}`}</p>
      {t.job&&<p className="text-xs text-muted-foreground">{String(jobs.data?.find(j=>j.id===t.job)?.payload.title??"İş")}</p>}
      {t.checks.map((c,i)=><label key={i} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.done}
        onChange={e=>update(t,{checks:t.checks.map((v,j)=>i===j?{...v,done:e.target.checked}:v)})}/>{c.text}</label>)}
      <select aria-label="Görev durumu" className={fieldClass} value={t.status} onChange={e=>update(t,{status:e.target.value as TaskStatus,
        position:betweenPositions(tasks.filter(x=>x.id!==t.id&&x.status===e.target.value).at(-1)?.position)})}>
        {TASK_STATUSES.map(s=><option key={s}>{s}</option>)}</select>
    </article>;
  }
  return <FeaturePage icon={Columns3} title="Görev panosu" description="İşleri sütunlara ve haftanın günlerine göre planlayın.">
    <FeatureCard title="Görev ekle">
      <div className="grid gap-3 sm:grid-cols-2">
        <FeatureField label="Başlık"><input className={fieldClass} value={title} onChange={e=>setTitle(e.target.value)}/></FeatureField>
        <FeatureField label="İş"><select className={fieldClass} value={job} onChange={e=>setJob(e.target.value)}><option value="">Bağlantısız</option>
          {(jobs.data??[]).map(j=><option key={j.id} value={j.id}>{String(j.payload.title??j.id)}</option>)}</select></FeatureField>
        <FeatureField label="Atanan"><input className={fieldClass} value={assignee} onChange={e=>setAssignee(e.target.value)}/></FeatureField>
        <FeatureField label="Öncelik"><select className={fieldClass} value={priority} onChange={e=>setPriority(e.target.value)}>{["Düşük","Normal","Yüksek"].map(p=><option key={p}>{p}</option>)}</select></FeatureField>
        <FeatureField label="Son tarih"><input className={fieldClass} type="date" value={due} onChange={e=>setDue(e.target.value)}/></FeatureField>
        <FeatureField label="Kontrol listesi"><textarea className={fieldClass} value={checklist} onChange={e=>setChecklist(e.target.value)}/></FeatureField>
      </div><Button disabled={!title.trim()||save.isPending} onClick={add}><Plus/>Görev ekle</Button>
    </FeatureCard>
    <FeatureCard title="Plan">
      {overdue.length>0&&<p role="status" className="rounded-lg bg-amber-100 p-2 text-sm text-amber-950">{overdue.length} gecikmiş görev</p>}
      <div className="flex flex-wrap gap-2"><Button variant={view==="board"?"default":"outline"} onClick={()=>setView("board")}><Columns3/>Pano</Button>
        <Button variant={view==="week"?"default":"outline"} onClick={()=>setView("week")}><CalendarDays/>Hafta</Button></div>
      <input aria-label="Görevleri filtrele" className={fieldClass} placeholder="Kişi, iş, öncelik veya başlık" value={filter} onChange={e=>setFilter(e.target.value)}/>
      <FeatureStatus loading={records.isLoading} error={records.isError} empty={!filtered.length}/>
      {view==="board"?<div className="grid gap-3 md:grid-cols-3">{TASK_STATUSES.map(s=><section key={s} data-status={s} className="space-y-2 rounded-xl bg-muted/50 p-2">
        <h3 className="p-2 font-semibold">{s}</h3>{filtered.filter(t=>t.status===s).map(card)}</section>)}</div>:
        <><input aria-label="Hafta seç" type="date" className={fieldClass} value={day} onChange={e=>setDay(e.target.value)}/>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{weekDays(day).map(d=><section key={d} data-day={d} className="space-y-2 rounded-xl bg-muted/50 p-2">
            <h3 className="font-semibold">{d}</h3>{filtered.filter(t=>t.due===d).map(card)}</section>)}</div></>}
    </FeatureCard>
  </FeaturePage>;
}
