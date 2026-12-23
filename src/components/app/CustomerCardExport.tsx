import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Payload } from "@/lib/work";

export function CustomerCardExport({ payload, customer }: { payload: Payload; customer: string }) {
  const [description, setDescription] = useState("");
  const [includeWarranty, setIncludeWarranty] = useState(true);
  function exportCard() {
    const doc = document.implementation.createHTMLDocument("İş özeti");
    const meta = doc.createElement("meta"); meta.setAttribute("charset", "utf-8"); doc.head.append(meta);
    const style = doc.createElement("style");
    style.textContent = "body{font:16px system-ui;max-width:640px;margin:40px auto;padding:16px;color:#18202c}h1{font-size:24px}section{border-top:1px solid #ddd;padding:12px 0;white-space:pre-wrap}";
    doc.head.append(style);
    const title = doc.createElement("h1"); title.textContent = String(payload.title ?? "İş özeti"); doc.body.append(title);
    const entries: [string, string][] = [
      ["Müşteri", customer], ["Tarih", String(payload.date ?? "")], ["Durum", String(payload.status ?? "")],
      ["Açıklama", description], ["Garanti bitişi", includeWarranty ? String(payload.warranty_until ?? "") : ""],
    ];
    for (const [label, value] of entries) {
      if (!value) continue;
      const section = doc.createElement("section"), heading = doc.createElement("strong"), body = doc.createElement("p");
      heading.textContent = label; body.textContent = value; section.append(heading, body); doc.body.append(section);
    }
    const url = URL.createObjectURL(new Blob(["<!doctype html>\n", doc.documentElement.outerHTML], { type: "text/html;charset=utf-8" }));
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
