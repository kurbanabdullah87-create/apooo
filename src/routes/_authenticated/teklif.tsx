import { drawPdfTable, finishPdfTables, formatPdfMoney, setPdfFont } from "@/lib/pdf-table";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { ArrowRight, FileDown, MessageCircle, Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_NAME } from "@/config/app";
import { formatTL, todayISO } from "@/lib/finance";
import { calculateOffer, offerConversionRate, type OfferLine } from "@/lib/offers";
import { OfferRevisions } from "@/components/app/OfferRevisions";
import { pageHead, useRecords, useSaveRecord, type Payload, type WorkRecord } from "@/lib/work";
import { useLanguage } from "@/lib/language";
import { saveFile } from "@/lib/file-transfer";
import { preparePdfText } from "@/lib/pdf-font";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { toast } from "sonner";
import { useStructuredDraft } from "@/lib/form-draft";

export const Route = createFileRoute("/_authenticated/teklif")({
  head: () => pageHead("Teklif ve Proforma", "Teklif oluşturun, paylaşın ve işe dönüştürün."),
  component: OffersPage,
});

type OfferStatus = "Taslak" | "Gönderildi" | "Onaylandı" | "Reddedildi";
type OfferRow = WorkRecord & { payload: Payload & { status?: OfferStatus; items_json?: string } };
const emptyLine = (): OfferLine & { kind: "service" | "material" } => ({
  description: "",
  quantity: 1,
  unitPrice: 0,
  kind: "service",
});
function readLines(row: OfferRow): (OfferLine & { kind?: string })[] {
  try {
    const value: unknown = JSON.parse(String(row.payload.items_json ?? "[]"));
    return Array.isArray(value)
      ? value.filter(
          (line): line is OfferLine & { kind?: string } =>
            !!line &&
            typeof line === "object" &&
            typeof line.description === "string" &&
            Number.isFinite(Number(line.quantity)) &&
            Number.isFinite(Number(line.unitPrice)),
        )
      : [];
  } catch {
    return [];
  }
}

function OffersPage() {
  const { activeProfile } = useBusinessProfile();
  const { t } = useLanguage();
  const offers = useRecords("offer");
  const existingJobs = useRecords("job");
  const jobs = useSaveRecord("job");
  const save = useSaveRecord("offer");
  const rows = (offers.data ?? []) as OfferRow[];
  const [title, setTitle] = useState("");
  const [customer, setCustomer] = useState("");
  const [validUntil, setValidUntil] = useState(todayISO());
  const [vatRate, setVatRate] = useState("20");
  const [discount, setDiscount] = useState("0");
  const [lines, setLines] = useState<(OfferLine & { kind: "service" | "material" })[]>([
    emptyLine(),
  ]);
  const draftValue = useMemo(() => ({ title, customer, validUntil, vatRate, discount, lines }), [title, customer, validUntil, vatRate, discount, lines]);
  const draft = useStructuredDraft(true, "Teklif", draftValue, (value) => {
    setTitle(value.title); setCustomer(value.customer); setValidUntil(value.validUntil); setVatRate(value.vatRate); setDiscount(value.discount); setLines(value.lines);
  });
  const totals = useMemo(
    () => calculateOffer(lines, Number(vatRate) || 0, Number(discount) || 0),
    [lines, vatRate, discount],
  );
  const conversion = offerConversionRate(
    rows.map((row) => ({ status: row.payload.status ?? null })),
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || !customer.trim()) {
      const field = document.getElementById(!title.trim() ? "offer-title" : "offer-customer");
      field?.focus();
      if (field instanceof HTMLInputElement) {
        field.setCustomValidity(!title.trim() ? t("Teklif başlığını girin.") : t("Müşteri adını girin."));
        field.reportValidity();
        field.setCustomValidity("");
      }
      return;
    }
    if (
      !title.trim() ||
      !customer.trim() ||
      !lines.length ||
      lines.some((line) => !line.description.trim() || !(line.quantity > 0) || line.unitPrice < 0)
    ) {
      toast.error(t("Başlık, müşteri ve geçerli teklif kalemlerini girin."));
      return;
    }
    await save.mutateAsync({
      payload: {
        title: title.trim(),
        customer_name: customer.trim(),
        valid_until: validUntil,
        status: "Taslak",
        items_json: JSON.stringify(lines),
        subtotal: totals.subtotal,
        discount: totals.discount,
        vat_rate: Number(vatRate) || 0,
        total: totals.total,
        created_on: todayISO(),
      },
    });
    draft.clear();
    setTitle("");
    setCustomer("");
    setLines([emptyLine()]);
    setDiscount("0");
  };

  const changeStatus = (row: OfferRow, status: OfferStatus) =>
    save.mutate({ id: row.id, payload: { ...row.payload, status } });

  const exportPdf = async (row: OfferRow) => {
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
      const pdfText = await preparePdfText(doc);
      let logoAdded = false;
      if (activeProfile?.logo_url) {
        try {
          const response = await fetch(activeProfile.logo_url, { signal: AbortSignal.timeout(4_000) });
          if (response.ok) {
            const logoUrl = URL.createObjectURL(await response.blob());
            try {
              const image = new Image();
              image.src = logoUrl;
              await image.decode();
              const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
              const canvas = document.createElement("canvas");
              canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
              canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
              const context = canvas.getContext("2d");
              if (context) {
                context.drawImage(image, 0, 0, canvas.width, canvas.height);
                const size = 24 / Math.max(canvas.width, canvas.height);
                doc.addImage(canvas, "PNG", 192 - canvas.width * size, 14, canvas.width * size, canvas.height * size);
                logoAdded = true;
              }
            } finally {
              URL.revokeObjectURL(logoUrl);
            }
          }
        } catch {
          // Keep the profile name if the logo cannot be loaded.
        }
      }
      setPdfFont(doc, "bold");
      doc.setFontSize(18);
      const heading: string[] = doc.splitTextToSize(pdfText(
        activeProfile?.name ? APP_NAME + " · " + activeProfile.name : APP_NAME,
      ), logoAdded ? 144 : 174);
      doc.text(heading, 18, 22);
      let y = 22 + (heading.length - 1) * 8;
      setPdfFont(doc, "normal");
      doc.setFontSize(14);
      doc.text(pdfText(t("Teklif / Proforma")), 18, y += 12);
      doc.setFontSize(10);
      doc.text(pdfText(t("Müşteri") + ": " + String(row.payload.customer_name ?? "")), 18, y += 10);
      doc.text(pdfText(t("Geçerlilik tarihi") + ": " + String(row.payload.valid_until ?? "")), 18, y += 7);
      const title: string[] = doc.splitTextToSize(pdfText(String(row.payload.title ?? "")), 174);
      doc.text(title, 18, y += 8);
      y += title.length * 4 + 4;
      const rows = readLines(row).map((line) => [
        line.description, String(line.quantity), formatPdfMoney(Number(line.unitPrice)),
      ]);
      rows.push(
        [t("Ara toplam"), "", formatPdfMoney(Number(row.payload.subtotal ?? 0))],
        [t("İndirim"), "", formatPdfMoney(Number(row.payload.discount ?? 0))],
        [t("KDV dâhil toplam"), "", formatPdfMoney(Number(row.payload.total ?? 0))],
      );
      drawPdfTable(doc, {
        x: 18, y, text: pdfText, rows,
        columns: [
          { header: t("Açıklama"), width: 104 },
          { header: t("Miktar"), width: 25, align: "right" },
          { header: t("Birim fiyat / tutar"), width: 45, align: "right" },
        ],
      });
      finishPdfTables(doc, pdfText);
      await saveFile(doc.output("blob"), `teklif-${row.id.slice(0, 8)}.pdf`);
    } catch {
      toast.error(t("PDF oluşturulamadı."));
    }
  };

  const share = async (row: OfferRow) => {
    const text = `${String(row.payload.customer_name ?? "Merhaba")}, ${String(row.payload.title ?? "iş")}: ${formatTL(Number(row.payload.total ?? 0))}. ${t("Teklif geçerlilik tarihi")}: ${String(row.payload.valid_until ?? "")}.`;
    try {
      if (navigator.share)
        await navigator.share({ title: String(row.payload.title ?? t("Teklif")), text });
      else
        window.open(
          `https://wa.me/?text=${encodeURIComponent(text)}`,
          "_blank",
          "noopener,noreferrer",
        );
      if (row.payload.status === "Taslak") changeStatus(row, "Gönderildi");
    } catch (error) {
      if (!(error instanceof Error && /cancel|abort/i.test(error.name + error.message)))
        toast.error(t("Paylaşım açılamadı."));
    }
  };

  const convert = async (row: OfferRow) => {
    if (row.payload.status !== "Onaylandı") {
      toast.error(t("Önce teklifi onaylandı olarak işaretleyin."));
      return;
    }
    if (row.payload.converted_job_id) {
      toast.message(t("Bu teklif zaten işe dönüştürüldü."));
      return;
    }
    if (existingJobs.isLoading) {
      toast.message(t("İş kayıtları yükleniyor."));
      return;
    }
    if (existingJobs.isError) {
      toast.error(t("İş kayıtları doğrulanamadı; tekrar deneyin."));
      return;
    }
    const existingJob = existingJobs.data?.find((job) => job.payload.offer_record_id === row.id);
    if (existingJob) {
      await save.mutateAsync({
        id: row.id,
        payload: { ...row.payload, converted_job_id: existingJob.id },
      });
      toast.message(t("Bu teklif zaten işe dönüştürüldü."));
      return;
    }
    const offerLines = readLines(row);
    const jobId = await jobs.mutateAsync({
      payload: {
        title: String(row.payload.title ?? t("Teklif işi")),
        customer_name: String(row.payload.customer_name ?? ""),
        status: "Teklif",
        date: todayISO(),
        price: Number(row.payload.total ?? 0),
        material_cost: offerLines
          .filter((line) => line.kind === "material")
          .reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
        offer_record_id: row.id,
      },
    });
    await save.mutateAsync({ id: row.id, payload: { ...row.payload, converted_job_id: jobId } });
  };

  const updateLine = (
    index: number,
    patch: Partial<OfferLine & { kind: "service" | "material" }>,
  ) =>
    setLines((current) =>
      current.map((line, rowIndex) => (rowIndex === index ? { ...line, ...patch } : line)),
    );

  return (
    <main className="mx-auto max-w-5xl space-y-6 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-primary">
            {t("Satış araçları")}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Teklif ve Proforma")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Teklif oluşturun, paylaşın ve onaylananı işe dönüştürün.")}
          </p>
        </div>
        <div className="rounded-2xl border bg-card px-4 py-3">
          <span className="text-xs text-muted-foreground">{t("Onay dönüşümü")}</span>
          <p className="text-xl font-bold tabular-nums">{rows.some((row) => row.payload.status != null && row.payload.status !== "Taslak") ? `${conversion}%` : "N/A"}</p>
        </div>
      </header>
      <form
        onSubmit={(event) => void submit(event)}
        onChangeCapture={draft.touch}
        onClickCapture={(event) => { if ((event.target as HTMLElement).closest('button[type="button"]')) draft.touch(); }}
        className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6"
      >
        {draft.available && <Button type="button" variant="outline" onClick={draft.restore}>Taslağı aç</Button>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="offer-title">{t("Teklif başlığı")}</Label>
            <Input
              id="offer-title"
              required
              maxLength={120}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t("Örn. Banyo tadilatı")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="offer-customer">{t("Müşteri adı")}</Label>
            <Input
              id="offer-customer"
              required
              maxLength={120}
              value={customer}
              onChange={(event) => setCustomer(event.target.value)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t("Teklif kalemleri")}</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLines((current) => [...current, emptyLine()])}
            >
              <Plus className="size-4" />
              {t("Kalem ekle")}
            </Button>
          </div>
          {lines.map((line, index) => (
            <div
              key={index}
              className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_110px_130px_140px_44px]"
            >
              <div className="space-y-1">
                <Label htmlFor={`offer-line-${index}`}>{t("Açıklama")}</Label>
                <Input
                  id={`offer-line-${index}`}
                  required
                  value={line.description}
                  onChange={(event) => updateLine(index, { description: event.target.value })}
                  placeholder={t("Örn. Banyo tadilatı")}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`offer-kind-${index}`}>{t("Tür")}</Label>
                <select
                  id={`offer-kind-${index}`}
                  value={line.kind}
                  onChange={(event) =>
                    updateLine(index, { kind: event.target.value as "service" | "material" })
                  }
                  className="h-10 w-full rounded-xl border bg-background px-2 text-sm"
                >
                  <option value="service">{t("Hizmet")}</option>
                  <option value="material">{t("Malzeme")}</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`offer-qty-${index}`}>{t("Miktar")}</Label>
                <Input
                  id={`offer-qty-${index}`}
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={line.quantity}
                  onChange={(event) => updateLine(index, { quantity: Number(event.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`offer-price-${index}`}>{t("Birim fiyat ₺")}</Label>
                <Input
                  id={`offer-price-${index}`}
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={line.unitPrice}
                  onChange={(event) => updateLine(index, { unitPrice: Number(event.target.value) })}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="self-end"
                aria-label={t("Kalemi kaldır")}
                disabled={lines.length === 1}
                onClick={() =>
                  setLines((current) => current.filter((_, rowIndex) => rowIndex !== index))
                }
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="offer-vat">{t("KDV oranı %")}</Label>
            <Input
              id="offer-vat"
              type="number"
              min="0"
              max="100"
              value={vatRate}
              onChange={(event) => setVatRate(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="offer-discount">{t("İndirim ₺")}</Label>
            <Input
              id="offer-discount"
              type="number"
              min="0"
              step="0.01"
              value={discount}
              onChange={(event) => setDiscount(event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="offer-valid">{t("Geçerlilik tarihi")}</Label>
            <Input
              id="offer-valid"
              type="date"
              min={todayISO()}
              value={validUntil}
              onChange={(event) => setValidUntil(event.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3 border-t pt-4">
          <div className="text-sm text-muted-foreground">
            {t("Ara toplam")}: {formatTL(totals.subtotal)} · {t("KDV")}: {formatTL(totals.vat)}
            <p className="text-xl font-bold text-foreground">
              {t("Toplam")}: {formatTL(totals.total)}
            </p>
          </div>
          <Button className="min-h-11" disabled={save.isPending}>
            <Send className="size-4" />
            {save.isPending ? t("Kaydediliyor…") : t("Taslak kaydet")}
          </Button>
        </div>
      </form>
      <section className="space-y-3" aria-labelledby="offers-list-title">
        <h2 id="offers-list-title" className="text-lg font-semibold">
          {t("Kayıtlı teklifler")}
        </h2>
        {offers.isLoading ? (
          <div
            className="h-24 animate-pulse rounded-2xl bg-muted"
            aria-label={t("Teklifler yükleniyor")}
          />
        ) : offers.isError ? (
          <p
            role="alert"
            className="rounded-xl border border-destructive/30 p-4 text-sm text-destructive"
          >
            {t("Teklifler yüklenemedi. Yeniden deneyin.")}
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            {t("Henüz teklif yok. İlk teklifinizi yukarıdan oluşturun.")}
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {rows.map((row) => (
              <article key={row.id} className="space-y-3 rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">
                      {String(row.payload.title ?? t("Teklif"))}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {String(row.payload.customer_name ?? "")} · {t("Geçerli")}:{" "}
                      {String(row.payload.valid_until ?? "")}
                    </p>
                  </div>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold">
                    {t(row.payload.status ?? "Taslak")}
                  </span>
                </div>
                <p className="text-xl font-bold tabular-nums">
                  {formatTL(Number(row.payload.total ?? 0))}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void exportPdf(row)}
                  >
                    <FileDown className="size-4" />
                    {t("PDF")}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => void share(row)}>
                    <MessageCircle className="size-4" />
                    {t("Paylaş")}
                  </Button>
                  <select
                    aria-label={t("Teklif durumu")}
                    value={row.payload.status ?? "Taslak"}
                    onChange={(event) => changeStatus(row, event.target.value as OfferStatus)}
                    className="h-9 rounded-xl border bg-background px-2 text-xs"
                  >
                    <option value="Taslak">{t("Taslak")}</option>
                    <option value="Gönderildi">{t("Gönderildi")}</option>
                    <option value="Onaylandı">{t("Onaylandı")}</option>
                    <option value="Reddedildi">{t("Reddedildi")}</option>
                  </select>
                  {row.payload.status === "Onaylandı" && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void convert(row)}
                      disabled={jobs.isPending || Boolean(row.payload.converted_job_id)}
                    >
                      {row.payload.converted_job_id ? (
                        t("İşe aktarıldı")
                      ) : (
                        <>
                          {t("İşe dönüştür")}
                          <ArrowRight className="size-4" />
                        </>
                      )}
                    </Button>
                  )}
                </div>
                <OfferRevisions row={row} lines={readLines(row)}
                  related={rows.filter((r) => String(r.payload.revision_root ?? r.id) === String(row.payload.revision_root ?? row.id))}
                  save={(payload) => save.mutateAsync({ payload })} />
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
