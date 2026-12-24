import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const steps = [
  ["Hoş geldiniz", "Panelde günün işlerini ve finans özetini görebilirsiniz."],
  ["Hızlı ekle", "Artı düğmesinden iş, tahsilat ve gider kaydı açabilirsiniz."],
  ["Genel arama", "Üst çubuktan müşteri, iş ve teklif arayabilirsiniz."],
  ["Yardım", "Tanıtımı Ayarlar bölümünden yeniden açabilirsiniz."],
] as const;

export function WelcomeGuide() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  useEffect(() => {
    try { if (!localStorage.getItem("saha-guide-seen")) setOpen(true); } catch { /* Storage is optional. */ }
    const show = () => { setStep(0); setOpen(true); };
    window.addEventListener("saha-show-guide", show);
    return () => window.removeEventListener("saha-show-guide", show);
  }, []);
  function close() {
    try { localStorage.setItem("saha-guide-seen", "1"); } catch { /* Storage is optional. */ }
    setOpen(false);
  }
  const current = steps[step] ?? steps[0];
  return <Dialog open={open} onOpenChange={(next) => { if (!next) close(); else setOpen(true); }}>
    <DialogContent className="max-w-sm" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{current[0]}</DialogTitle></DialogHeader>
      <p className="text-sm text-muted-foreground">{current[1]}</p>
      <p className="text-xs text-muted-foreground">{step + 1} / {steps.length}</p>
      <div className="flex justify-between gap-2">
        <Button variant="ghost" onClick={close}>Atla</Button>
        <Button onClick={() => step === steps.length - 1 ? close() : setStep(step + 1)}>{step === steps.length - 1 ? "Bitir" : "İleri"}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}
