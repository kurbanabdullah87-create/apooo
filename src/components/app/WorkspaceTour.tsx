import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, LayoutDashboard, Settings, Users, Wallet } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLanguage } from "@/lib/language";

const steps = [
  { icon: LayoutDashboard, title: "Genel bakış", text: "Panelde günlük işlerinizin ve finans kayıtlarınızın özetini görebilirsiniz." },
  { icon: CalendarDays, title: "İşler ve yevmiye", text: "İşleri, randevuları ve yevmiye kayıtlarını ilgili bölümlerden yönetin." },
  { icon: Users, title: "Müşteriler", text: "Cari kartlardan müşteri bilgilerine ve tahsilat hareketlerine ulaşın." },
  { icon: Wallet, title: "Para akışı", text: "Kasa ve para akışı bölümünde gelir, gider ve hareketlerinizi izleyin." },
  { icon: Settings, title: "Ayarlar", text: "Üstteki Ayarlar düğmesinden görünüm, dil, bildirim ve hesap tercihlerinizi düzenleyin." },
];

export function WorkspaceTour({ userId, isOwner }: { userId: string; isOwner: boolean }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const storageKey = `saha-workspace-tour-v1:${userId}`;
  useEffect(() => {
    try { if (!localStorage.getItem(storageKey)) setOpen(true); } catch { /* Storage may be unavailable. */ }
    const restart = () => { setStep(0); setOpen(true); };
    window.addEventListener("saha-start-workspace-tour", restart);
    return () => window.removeEventListener("saha-start-workspace-tour", restart);
  }, [storageKey]);
  const visibleSteps = isOwner ? steps : [steps[0]!, steps[1]!, steps[4]!];
  const current = visibleSteps[step] ?? visibleSteps[0]!;
  const Icon = current.icon;
  const finish = () => {
    try { localStorage.setItem(storageKey, "done"); } catch { /* The tour remains dismissible. */ }
    setOpen(false);
    setStep(0);
  };
  return <Dialog open={open} onOpenChange={(next) => { if (!next) finish(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto p-5 sm:p-6">
      <DialogHeader className="text-left">
        <div className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-6" aria-hidden="true"/></div>
        <p className="text-xs font-semibold text-primary">{t("Uygulama tanıtımı")} · {step + 1}/{visibleSteps.length}</p>
        <DialogTitle>{t(current.title)}</DialogTitle>
        <DialogDescription>{t(current.text)}</DialogDescription>
      </DialogHeader>
      <div className="flex gap-1.5" aria-label={`${step + 1}/${visibleSteps.length}`}>
        {visibleSteps.map((item, index) => <span key={item.title} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-primary" : "bg-muted"}`}/>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" onClick={finish}>{t("Atla")}</Button>
        <div className="flex gap-2">
          {step > 0 && <Button type="button" variant="outline" size="icon" aria-label={t("Geri")} onClick={() => setStep(step - 1)}><ArrowLeft className="size-4"/></Button>}
          <Button type="button" onClick={() => step === visibleSteps.length - 1 ? finish() : setStep(step + 1)}>
            {step === visibleSteps.length - 1 ? <>{t("Bitir")} <Check className="ml-2 size-4"/></> : <>{t("İleri")} <ArrowRight className="ml-2 size-4"/></>}
          </Button>
        </div>
      </div>
      {step === visibleSteps.length - 1 && <Link to="/ayarlar" onClick={finish} className="text-center text-sm font-medium text-primary underline underline-offset-4">{t("Ayarları aç")}</Link>}
    </DialogContent>
  </Dialog>;
}
