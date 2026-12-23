import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { materialSuggestions } from "@/lib/assistant-insights";
import { checklistForWork } from "@/lib/assistant-utilities";
import { todayISO } from "@/lib/finance";

export function WorkflowBuilder() {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState("09:00");
  const [materials, setMaterials] = useState("");
  const [checklist, setChecklist] = useState("");
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  function generate() {
    setMaterials(materialSuggestions(title).join("\n"));
    setChecklist(checklistForWork(title).join("\n"));
    setPreview(false);
  }
  function openForm() {
    try {
      sessionStorage.setItem("saha.workflow-draft", JSON.stringify({
        title: title.trim(), date, time, checklist_draft: checklist.trim(),
        notes: materials.trim() ? "Malzeme listesi\n" + materials.trim() : "",
      }));
      window.dispatchEvent(new Event("saha-request-job-form"));
    } catch { setError("Taslak aktarılamadı. Alanları iş formuna elle girin."); }
  }
  return <details className="rounded-2xl border bg-card p-4">
    <summary className="cursor-pointer text-sm font-semibold">İş akışı oluştur</summary>
    <div className="mt-3 space-y-3">
      <label className="block text-xs">İş adı<Input value={title} onChange={(e) => { setTitle(e.target.value); setPreview(false); }} /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">Tarih<Input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPreview(false); }} /></label>
        <label className="text-xs">Saat<Input type="time" value={time} onChange={(e) => { setTime(e.target.value); setPreview(false); }} /></label>
      </div>
      <Button variant="outline" disabled={!title.trim()} onClick={generate}>Liste öner</Button>
      <label className="block text-xs">Kontrol adımları<textarea className="mt-1 min-h-20 w-full rounded-lg border bg-background p-2" value={checklist} onChange={(e) => { setChecklist(e.target.value); setPreview(false); }} /></label>
      <label className="block text-xs">Malzemeler<textarea className="mt-1 min-h-20 w-full rounded-lg border bg-background p-2" value={materials} onChange={(e) => { setMaterials(e.target.value); setPreview(false); }} /></label>
      {preview ? <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
        <p className="font-semibold">Değişiklik önizlemesi</p>
        <p>Önce · Yeni kayıt yok</p><p>Sonra · {title} · {date} {time}</p>
        <p className="whitespace-pre-line text-xs">{checklist}</p><p className="whitespace-pre-line text-xs">{materials}</p>
        <Button onClick={openForm}>İş formuna aktar</Button>
        <Button variant="ghost" onClick={() => setPreview(false)}>Düzenle</Button>
      </div> : <Button disabled={!title.trim() || !date || !time} onClick={() => setPreview(true)}>Önizle</Button>}
      {error && <p role="status" className="text-xs">{error}</p>}
    </div>
  </details>;
}
