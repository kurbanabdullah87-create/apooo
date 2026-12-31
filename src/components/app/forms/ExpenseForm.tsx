import { useEffect, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpsert } from "@/lib/data";
import { ReceiptPhotoField } from "@/components/app/MediaTools";
import { supabase } from "@/integrations/supabase/client";
import { useRecords } from "@/lib/work";
import { canUseExpenseCategory, EXPENSE_LABELS, todayISO, type ExpenseCategory } from "@/lib/finance";
import { cn } from "@/lib/utils";
import { suggestExpenseCategory } from "@/lib/categorize";
import { useMe } from "@/hooks/use-me";
import { useNavigate } from "@tanstack/react-router";
import { PlanUpgradeCTA } from "@/components/app/PlanUpgradeCTA";
import { FormDrawer } from "./FormDrawer";
import { useLanguage } from "@/lib/language";

export function ExpenseForm({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const me = useMe();
  const [category, setCategory] = useState<ExpenseCategory>("diger");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayISO());
  const [receiptPath, setReceiptPath] = useState<string | null>(null);
  const [expenseId, setExpenseId] = useState(crypto.randomUUID());
  const [jobRecordId, setJobRecordId] = useState("");
  const [suggestion, setSuggestion] = useState<ExpenseCategory | null>(null);
  const jobs = useRecords("job");
  const canUseCategory = (value: ExpenseCategory) => canUseExpenseCategory(value, me.data?.canUseFeature ?? (() => true));
  const canUseReceipt = true;
  const canLinkToJob = true;
  function close(openNow: boolean) {
    if (!openNow && receiptPath) void supabase.storage.from("saha-media").remove([receiptPath]);
    if (!openNow) setReceiptPath(null);
    onOpenChange(openNow);
  }
  // Keep the client-generated ID for the receipt upload, but create a new row.
  const upsert = useUpsert("expenses", { insertOnly: true });
  const validAmount = /^\d+(?:[,.]\d{1,2})?$/.test(amount.trim()) && Number(amount.replace(",", ".")) > 0 && Number(amount.replace(",", ".")) <= 1e12;

  useEffect(() => {
    if (open) {
      setCategory("diger");
      setAmount("");
      setDescription("");
      setDate(todayISO());
      setReceiptPath(null);
      setExpenseId(crypto.randomUUID());
      setJobRecordId("");
    }
  }, [open]);
  useEffect(() => {
    const timer = window.setTimeout(() => setSuggestion(suggestExpenseCategory(description)), 500);
    return () => window.clearTimeout(timer);
  }, [description]);

  return (
    <FormDrawer
      open={open}
      onOpenChange={close}
      title={t("Gider ekle")}
      busy={upsert.isPending}
      canSubmit={validAmount && Boolean(date)}
      onSubmit={async () => {
        if (!me.data?.canUseFeature("giderler")) return void toast.error(t("Gider kaydı bu hesapta yönetici tarafından kapalı."));
        const rawAmount = amount.trim();
        if (!/^\d+(?:[,.]\d{1,2})?$/.test(rawAmount)) { toast.error(t("Pozitif bir tutar girin; bilimsel gösterim kullanmayın.")); return; }
        const n = Number(rawAmount.replace(",", "."));
        if (!Number.isFinite(n) || !(n > 0) || n > 1e12) { toast.error(t("Tutar 1 trilyon TL sınırını aşamaz.")); return; }
        try {
          await upsert.mutateAsync({ id: expenseId, category: canUseCategory(category) ? category : "diger", amount: n, description: description.trim() || null, occurred_on: date, receipt_photo_url: canUseReceipt ? receiptPath : null, job_record_id: canLinkToJob ? jobRecordId || null : null });
          onOpenChange(false);
        } catch {
          if (receiptPath) await supabase.storage.from("saha-media").remove([receiptPath]);
        }
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="expense-amount">{t("Tutar (TL)")}</Label>
        <Input className="num h-14 text-2xl" id="expense-amount" autoFocus inputMode="decimal" aria-invalid={Boolean(amount && !validAmount)} aria-describedby={amount && !validAmount ? "expense-amount-error" : undefined} value={amount} onChange={(e) => setAmount(e.target.value)} />
        {amount && !validAmount && <p id="expense-amount-error" className="text-sm text-destructive">{t("Geçerli ve sıfırdan büyük bir tutar girin.")}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="expense-description">{t("Açıklama")}</Label>
        <Input id="expense-description" className="h-12" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      {suggestion && suggestion !== category && canUseCategory(suggestion) && <button type="button" onClick={() => setCategory(suggestion)} className="animate-slide-up-fade w-fit rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">✦ Tahmin: {EXPENSE_LABELS[suggestion]} · uygula</button>}
      <div className="space-y-2">
        <Label htmlFor="expense-date">{t("Tarih")}</Label>
        <Input id="expense-date" className="h-12" required type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <details className="rounded-xl border bg-card/50 p-3"><summary className="cursor-pointer font-medium text-muted-foreground">{t("Daha fazla alan")}</summary><div className="mt-3 space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(EXPENSE_LABELS) as ExpenseCategory[]).map((c) => (
          <button
            type="button"
            key={c}
            aria-pressed={category === c}
            aria-disabled={!canUseCategory(c)}
            onClick={() => setCategory(c)}
            className={cn("rounded-xl border px-3 py-3 text-sm font-medium", category === c ? "border-primary bg-accent text-primary" : "bg-secondary", !canUseCategory(c) && "opacity-70")}
          >
            {t(EXPENSE_LABELS[c])}{!canUseCategory(c) && <span className="ml-1 inline-flex items-center gap-1 text-[10px] text-muted-foreground"><LockKeyhole className="size-3"/>{t("Premium")}</span>}
          </button>
        ))}
      </div>
      {canUseReceipt ? <ReceiptPhotoField recordId={expenseId} value={receiptPath} onChange={setReceiptPath}/> : <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-500/20 bg-violet-500/[.04] p-3"><div className="flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-4 shrink-0"/>Fiş fotoğrafı ve 500 ₺ üzeri fiş kuralı</div><PlanUpgradeCTA compact/></div>}
      {canLinkToJob ? <div className="space-y-2"><Label htmlFor="expense-job">İş bağlantısı <span className="font-normal text-muted-foreground">(opsiyonel · kârlılık raporu)</span></Label><select id="expense-job" className="h-11 w-full rounded-xl border bg-secondary px-3 text-sm" value={jobRecordId} onChange={(e) => setJobRecordId(e.target.value)}><option value="">Genel gider</option>{(jobs.data ?? []).map((job) => <option value={job.id} key={job.id}>{String(job.payload.title)} · {String(job.payload.date ?? "")}</option>)}</select></div> : <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-500/20 bg-violet-500/[.04] p-3"><div className="flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-4 shrink-0"/>İş bağlantısı ve kârlılık raporu</div><PlanUpgradeCTA compact/></div>}
      </div></details>
    </FormDrawer>
  );
}
