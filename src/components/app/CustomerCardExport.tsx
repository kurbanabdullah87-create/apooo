import { renderReportHtml } from "@/lib/report-template";
import { APP_NAME } from "@/config/app";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Payload } from "@/lib/work";

export function CustomerCardExport({ payload, customer }: { payload: Payload; customer: string }) {
  const [description, setDescription] = useState("");
  const [includeWarranty, setIncludeWarranty] = useState(true);
  function exportCard() {
    const entries = [["Müşteri",customer],["Tarih",String(payload.date ?? "")],
      ["Durum",String(payload.status ?? "")],["Açıklama",description],
      ["Garanti bitişi",includeWarranty ? String(payload.warranty_until ?? "") : ""]].filter(([,v])=>Boolean(v));
    const html=renderReportHtml({title:String(payload.title ?? "İş özeti"),number:"İş özeti",
      date:new Date().toLocaleDateString("tr-TR"),business:{name:APP_NAME},summary:[],
      columns:[{label:"Alan",width:30},{label:"Bilgi",width:100}],rows:entries});
    const url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
    const link = document.createElement("a"); link.href = url; link.download = "musteri-is-ozeti.html"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <details className="rounded-xl border bg-background p-3">
    <summary className="cursor-pointer text-sm font-medium">Müşteri özet kartı</summary>
    <div className="mt-2 space-y-2">
      <label className="block text-xs">Müşteriye gösterilecek açıklama
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-lg border bg-background p-2" />
      </label>
      {payload.warranty_until && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={includeWarranty} onChange={(e) => setIncludeWarranty(e.target.checked)} />Garanti tarihini ekle</label>}
      <Button variant="outline" onClick={exportCard}>HTML kartını indir</Button>
    </div>
  </details>;
}
