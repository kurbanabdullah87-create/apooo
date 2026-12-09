import { useState } from "react";
import { feedback } from "@/utils/feedback";
import { isSoundEnabled, setSoundEnabled } from "@/utils/sound";

export function SoundEffectsSetting() {
  const [enabled, setEnabled] = useState(isSoundEnabled);
  return <button type="button" role="switch" aria-checked={enabled} aria-label="Ses ve titreşim efektleri" onClick={() => { const next = !enabled; setSoundEnabled(next); setEnabled(next); feedback.toggle(); }} className="group flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border bg-card p-3 text-left transition duration-200 active:scale-[.99] motion-reduce:transition-none">
    <span><span className="block font-semibold">Ses ve titreşim efektleri</span><span className="text-xs text-muted-foreground">Dokunuşlarda kısa geri bildirim</span></span>
    <span className={`relative h-7 w-12 shrink-0 rounded-full p-1 transition-colors duration-300 ${enabled ? "bg-primary shadow-[0_0_16px_color-mix(in_oklch,var(--primary)_45%,transparent)]" : "bg-muted"}`}><span className={`block size-5 rounded-full bg-background shadow-sm transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] group-active:scale-110 ${enabled ? "translate-x-5" : "translate-x-0"}`}/></span>
  </button>;
}
