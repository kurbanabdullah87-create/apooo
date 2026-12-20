import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BadgeCheck, CalendarPlus, Share2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, todayISO } from "@/lib/finance";
import { pageHead, useRecords, useSaveRecord, type WorkRecord } from "@/lib/work";
import { warrantyDaysRemaining, warrantyEndDate } from "@/lib/warranty";
import { useLanguage } from "@/lib/language";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/garanti")({
  head: () =>
    pageHead("Garanti ve Servis", "Tamamlanan işler için garanti tarihlerini takip edin."),
  component: WarrantyPage,
});
type Job = WorkRecord & {
  payload: WorkRecord["payload"] & {
    title?: string;
    status?: string;
    date?: string;
    completed_at?: string;
    customer_name?: string;
    warranty_until?: string;
    warranty_days?: number;
    warranty_followup_job_id?: string;
  };
};

function WarrantyPage() {
  const { t } = useLanguage();
  const query = useRecords("job");
  const save = useSaveRecord("job");
  const [selectedId, setSelectedId] = useState("");
  const [days, setDays] = useState("365");
  const [manualEnd, setManualEnd] = useState("");
  const jobs = useMemo(() => (query.data ?? []) as Job[], [query.data]);
  const finished = jobs.filter((job) => job.payload.status === "Tamamlandı");
  const covered = finished.filter((job) => Boolean(job.payload.warranty_until));
  const pending = finished.filter((job) => !job.payload.warranty_until);

  const assign = async (job: Job) => {
    const start = String(job.payload.completed_at ?? job.payload.date ?? todayISO()).slice(0, 10);
    const end = manualEnd || warrantyEndDate(start, Number(days));
    await save.mutateAsync({
      id: job.id,
      payload: {
        ...job.payload,
        warranty_start: start,
        warranty_days: Number(days),
        warranty_until: end,
      },
    });
    setSelectedId("");
    setManualEnd("");
  };

  const suggestMaintenance = async (job: Job) => {
    const existing = jobs.find((row) => row.payload.warranty_for_job_id === job.id);
    if (existing) {
      if (!job.payload.warranty_followup_job_id)
        await save.mutateAsync({
          id: job.id,
          payload: { ...job.payload, warranty_followup_job_id: existing.id },
        });
      toast.message(t("Bakım teklifi bu iş için zaten oluşturulmuş."));
      return;
    }
    if (job.payload.warranty_followup_job_id) {
      toast.message(t("Bakım teklifi bu iş için zaten oluşturulmuş."));
      return;
    }
    const followupId = await save.mutateAsync({
      payload: {
        title: `${t("Bakım teklifi")} · ${String(job.payload.title ?? t("İş"))}`,
        status: "Teklif",
        date: todayISO(),
        customer_name: String(job.payload.customer_name ?? ""),
        warranty_for_job_id: job.id,
        price: 0,
      },
    });
    await save.mutateAsync({
      id: job.id,
      payload: { ...job.payload, warranty_followup_job_id: followupId },
    });
  };

  const shareCard = async (job: Job) => {
    const text = `${t("Garanti kartı")}: ${String(job.payload.title ?? t("İş"))}\n${t("Müşteri")}: ${String(job.payload.customer_name ?? "")}\n${t("Garanti bitiş tarihi")}: ${String(job.payload.warranty_until ?? "")}`;
    try {
      if (navigator.share) await navigator.share({ title: t("Garanti kartı"), text });
      else await navigator.clipboard.writeText(text);
    } catch (error) {
      if (!(error instanceof Error && /cancel|abort/i.test(error.name + error.message)))
        toast.error(t("Paylaşım açılamadı."));
    }
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">
            {t("İş sonrası hizmet")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Garanti ve Servis")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Tamamlanan işlere garanti ekleyin, süreleri izleyin ve bakım teklifi oluşturun.")}
          </p>
        </div>
        <div className="rounded-2xl border bg-card px-4 py-3">
          <span className="text-xs text-muted-foreground">{t("Aktif garanti")}</span>
          <p className="text-xl font-bold tabular-nums">{covered.length}</p>
        </div>
      </header>
      {pending.length > 0 && (
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">{t("Garanti süresi ata")}</h2>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px_170px_auto] sm:items-end">
            <div className="space-y-1">
              <Label htmlFor="warranty-job">{t("Tamamlanan iş")}</Label>
              <select
                id="warranty-job"
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
                className="h-11 w-full rounded-xl border bg-background px-3 text-sm"
              >
                <option value="">{t("İş seçin")}</option>
                {pending.map((job) => (
                  <option key={job.id} value={job.id}>
                    {String(job.payload.title ?? t("İş"))} ·{" "}
                    {String(job.payload.customer_name ?? "")}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="warranty-days">{t("Süre (gün)")}</Label>
              <Input
                id="warranty-days"
                type="number"
                min="1"
                max="3650"
                value={days}
                onChange={(event) => setDays(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="warranty-end">{t("Bitiş tarihini seç (isteğe bağlı)")}</Label>
              <Input
                id="warranty-end"
                type="date"
                min={todayISO()}
                value={manualEnd}
                onChange={(event) => setManualEnd(event.target.value)}
              />
            </div>
            <Button
              type="button"
              className="min-h-11"
              disabled={!selectedId || save.isPending}
              onClick={() => {
                const job = pending.find((row) => row.id === selectedId);
                if (job) void assign(job);
              }}
            >
              <ShieldCheck className="size-4" />
              {t("Garanti ekle")}
            </Button>
          </div>
        </section>
      )}
      {query.isLoading ? (
        <div
          className="h-28 animate-pulse rounded-2xl bg-muted"
          aria-label={t("Garanti kayıtları yükleniyor")}
        />
      ) : query.isError ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive"
        >
          {t("Garanti kayıtları yüklenemedi.")}
        </p>
      ) : covered.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          {finished.length === 0
            ? t("Garanti eklemek için önce bir işi tamamlayın.")
            : t("Henüz garanti süresi atanmamış.")}
        </div>
      ) : (
        <section className="grid gap-3 md:grid-cols-2">
          {covered.map((job) => {
            const remaining = warrantyDaysRemaining(String(job.payload.warranty_until));
            const expired = remaining === null || remaining < 0;
            const dueSoon = !expired && remaining <= 30;
            return (
              <article key={job.id} className="space-y-3 rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{String(job.payload.title ?? t("İş"))}</h2>
                    <p className="text-sm text-muted-foreground">
                      {String(job.payload.customer_name ?? "")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${expired ? "bg-muted text-muted-foreground" : dueSoon ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary"}`}
                  >
                    {expired ? t("Süresi doldu") : `${remaining} ${t("gün kaldı")}`}
                  </span>
                </div>
                <p className="text-sm">
                  {t("Garanti bitiş tarihi")}:{" "}
                  <strong>{formatDate(String(job.payload.warranty_until))}</strong>
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void shareCard(job)}
                  >
                    <Share2 className="size-4" />
                    {t("Garanti kartını paylaş")}
                  </Button>
                  {(dueSoon || expired) && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void suggestMaintenance(job)}
                      disabled={save.isPending || Boolean(job.payload.warranty_followup_job_id)}
                    >
                      <CalendarPlus className="size-4" />
                      {job.payload.warranty_followup_job_id
                        ? t("Bakım teklifi oluşturuldu")
                        : t("Bakım teklifi oluştur")}
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <BadgeCheck className="size-3.5" />
                  {t("İş kaydıyla bağlantılı")}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
