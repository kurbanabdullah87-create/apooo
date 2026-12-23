import { applyVoiceJob, parseVoiceJob } from "@/lib/voice-job";
import { normalizeCommand } from "@/lib/assistant-planning";
import { checklistForWork } from "@/lib/assistant-utilities";
import { materialSuggestions } from "@/lib/assistant-insights";
import type { Customer } from "@/lib/data";

export function isJobRequest(input: string) {
  return /yeni is|is kaydi olustur|is ekle|randevu.*checklist|checklist.*malzeme/.test(
    normalizeCommand(input),
  );
}
export function jobDraft(input: string, customers: Customer[], today: string) {
  const time = input.match(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/)?.[0] ?? "";
  const date = new Date(today + "T12:00:00");
  if (normalizeCommand(input).includes("yarin")) date.setDate(date.getDate() + 1);
  const text = input
    .replace(time, "")
    .replace(
      /yeni iş|iş kaydı oluştur|iş ekle|yarın|bugün|randevu|checklist|malzeme listesi/giu,
      " ",
    );
  const draft = parseVoiceJob(text, customers);
  const items = materialSuggestions(draft.title);
  return {
    ...applyVoiceJob({}, draft),
    date: [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-"),
    time: time.padStart(time ? 5 : 0, "0"),
    checklist_draft: checklistForWork(draft.title).join("\n"),
    notes: [input, items.length ? "Önerilen malzemeler\n" + items.join("\n") : ""]
      .filter(Boolean)
      .join("\n"),
  };
}
export function servicePriority(ratio: number, repairs: number) {
  if (!Number.isFinite(ratio) || ratio < 0 || repairs < 0) return null;
  return Math.min(100, Math.round(Math.min(1, ratio) * 80 + Math.min(4, repairs) * 5));
}
