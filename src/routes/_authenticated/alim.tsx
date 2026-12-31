import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import {
  ShoppingCart, Plus, Trash2, Calendar, CreditCard,
  CheckCircle2, Clock, AlertCircle, FileText
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { pageHead, useRecords, useSaveRecord } from "@/lib/work";
import { formatTL, formatDate, todayISO } from "@/lib/finance";
import { toast } from "sonner";
import { useLanguage } from "@/lib/language";
import { z } from "zod";

export const Route = createFileRoute("/_authenticated/alim")({
  head: () => pageHead("Alım Defteri", "Makine ve ekipman alım takibi, taksit planı."),
  component: AlimDefteri,
});

type PaymentMethod = "nakit" | "kredi" | "taksit" | "leasing";
type InstallmentStatus = "odendi" | "bekliyor" | "gecikti";

interface Purchase {
  id: string;
  name: string;
  description: string;
  totalAmount: number;
  paidAmount: number;
  date: string;
  method: PaymentMethod;
  installments: number;
  paidInstallments: number;
  monthlyAmount: number;
  supplier: string;
  notes: string;
  payments: { date: string; amount: number; status: InstallmentStatus; note: string }[];
}

const METHOD_LABELS: Record<PaymentMethod, string> = {
  nakit: "Nakit", kredi: "Kredi Kartı", taksit: "Taksit", leasing: "Leasing",
};

const purchaseSchema = z.object({
  name: z.string(), description: z.string(), totalAmount: z.number().finite(),
  paidAmount: z.number().finite(), date: z.string(),
  method: z.enum(["nakit", "kredi", "taksit", "leasing"]),
  installments: z.number(), paidInstallments: z.number(), monthlyAmount: z.number().finite(),
  supplier: z.string(), notes: z.string(),
  payments: z.array(z.object({ date: z.string(), amount: z.number().finite(), status: z.enum(["odendi", "bekliyor", "gecikti"]), note: z.string() })),
});

function installmentDate(date: string, offset: number): string {
  const base = new Date(`${date}T12:00:00Z`);
  const day = base.getUTCDate();
  base.setUTCDate(1);
  base.setUTCMonth(base.getUTCMonth() + offset);
  const last = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
  base.setUTCDate(Math.min(day, last));
  return base.toISOString().slice(0, 10);
}

function AlimDefteri() {
  const { t } = useLanguage();
  const stockNeeds = useRecords("shopping");
  const stockMovements = useRecords("stock_movement");
  const saveStockNeed = useSaveRecord("shopping");
  const saveStockMovement = useSaveRecord("stock_movement");
  const stockNeedRows = (stockNeeds.data ?? []).filter((row) => row.payload.source === "inventory" || row.payload.source === "metraj" || row.payload.source === "supplier");
  const items = useMemo<Purchase[]>(() => (stockNeeds.data ?? []).flatMap((row) => {
    if (row.payload.source !== "purchase_ledger") return [];
    try {
      const parsed = purchaseSchema.safeParse({ ...row.payload, payments: JSON.parse(String(row.payload.payments_json ?? "[]")) });
      return parsed.success ? [{ id: row.id, ...parsed.data }] : [];
    } catch { return []; }
  }), [stockNeeds.data]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Purchase | null>(null);
  const [form, setForm] = useState<Partial<Purchase>>({ method: "taksit", installments: 1 });
  const [tab, setTab] = useState<"liste" | "detay">("liste");

  const totalDebt = useMemo(() => items.reduce((s, i) => s + (i.totalAmount - i.paidAmount), 0), [items]);

  async function markStockNeedPurchased(row: NonNullable<typeof stockNeeds.data>[number]) {
    const itemId = String(row.payload.inventory_item_id ?? "");
    const quantity = Number(row.payload.quantity ?? 0);
    if (!itemId && row.payload.source !== "inventory" && quantity > 0) {
      saveStockNeed.mutate({ id: row.id, payload: { ...row.payload, status: "Alındı", completed_on: todayISO() } });
      return;
    }
    if (!itemId || !(quantity > 0)) {
      toast.error(t("Stok bağlantısı veya miktar geçersiz."));
      return;
    }
    try {
      const alreadyReceived = (stockMovements.data ?? []).some(
        (movement) => movement.payload.shopping_record_id === row.id,
      );
      if (!alreadyReceived) {
        await saveStockMovement.mutateAsync({
          payload: {
            item_id: itemId,
            operation: "in",
            quantity,
            unit_cost: Number(row.payload.estimated_cost ?? 0) / quantity,
            shopping_record_id: row.id,
            date: todayISO(),
            notes: "Alış listesi tamamlandı",
          },
        });
      }
      await saveStockNeed.mutateAsync({
        id: row.id,
        payload: { ...row.payload, status: "Alındı", completed_on: todayISO() },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Alış listesi güncellenemedi."));
    }
  }

  async function persistPurchase(item: Purchase, existing: boolean) {
    const { id, payments, ...fields } = item;
    await saveStockNeed.mutateAsync({
      ...(existing ? { id } : {}),
      payload: { ...fields, source: "purchase_ledger", payments_json: JSON.stringify(payments) },
    });
  }

  async function save() {
    if (!form.name || !form.totalAmount) { toast.error("Ad ve tutar zorunludur"); return; }
    const total = Number(form.totalAmount);
    const inst = Number(form.installments ?? 1);
    if (!Number.isFinite(total) || total <= 0 || !Number.isInteger(inst) || inst < 1 || inst > 120) {
      toast.error("Geçerli bir tutar ve taksit sayısı girin."); return;
    }
    const installmentPlan = form.method === "taksit" || form.method === "leasing";
    const monthly = installmentPlan ? Math.floor(total * 100 / inst) / 100 : total;
    const purchaseDate = form.date ?? todayISO();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate) || !Number.isFinite(Date.parse(`${purchaseDate}T12:00:00Z`))) {
      toast.error("Geçerli bir alım tarihi girin."); return;
    }
    const payments = installmentPlan
      ? Array.from({ length: inst }, (_, i) => ({
          date: installmentDate(purchaseDate, i),
          amount: i === inst - 1 ? Math.round((total - monthly * (inst - 1)) * 100) / 100 : monthly,
          status: "bekliyor" as InstallmentStatus,
          note: "",
        }))
      : [{ date: purchaseDate, amount: total, status: "bekliyor" as InstallmentStatus, note: "" }];
    const item: Purchase = {
      id: crypto.randomUUID(),
      name: form.name ?? "",
      description: form.description ?? "",
      totalAmount: total,
      paidAmount: 0,
      date: form.date ?? todayISO(),
      method: form.method as PaymentMethod ?? "nakit",
      installments: inst,
      paidInstallments: 0,
      monthlyAmount: monthly,
      supplier: form.supplier ?? "",
      notes: form.notes ?? "",
      payments,
    };
    try { await persistPurchase(item, false); } catch { return; }
    setForm({ method: "taksit", installments: 1 });
    setOpen(false);
  }

  async function payInstallment(purchaseId: string, idx: number) {
    const p = items.find((item) => item.id === purchaseId);
    if (!p || p.payments[idx]?.status !== "bekliyor") return;
      const payments = p.payments.map((pay, i) => i === idx ? { ...pay, status: "odendi" as InstallmentStatus } : pay);
      const paidAmount = payments.filter(x => x.status === "odendi").reduce((s, x) => s + x.amount, 0);
      const paidInstallments = payments.filter(x => x.status === "odendi").length;
    try { await persistPurchase({ ...p, payments, paidAmount, paidInstallments }, true); } catch { return; }
  }

  if (tab === "detay" && selected) {
    const p = items.find(i => i.id === selected.id) ?? selected;
    const progress = p.totalAmount > 0 ? (p.paidAmount / p.totalAmount) * 100 : 0;
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setTab("liste")} className="flex items-center gap-2 text-sm text-muted-foreground">
          ← Listeye Dön
        </button>
        <div className="rounded-2xl border bg-card p-4">
          <div className="flex items-start gap-3 mb-4">
            <div className="rounded-xl bg-primary/10 p-2.5">
              <ShoppingCart className="size-5 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="font-bold text-lg">{p.name}</h2>
              {p.description && <p className="text-sm text-muted-foreground mt-0.5">{p.description}</p>}
              {p.supplier && <p className="text-xs text-muted-foreground">Tedarikçi: {p.supplier}</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <StatBox label="Toplam Tutar" value={formatTL(p.totalAmount)} />
            <StatBox label="Ödenen" value={formatTL(p.paidAmount)} color="text-green-600" />
            <StatBox label="Kalan Borç" value={formatTL(p.totalAmount - p.paidAmount)} color="text-destructive" />
            <StatBox label="Aylık Taksit" value={p.method === "taksit" ? formatTL(p.monthlyAmount) : "Peşin"} />
          </div>
          <div className="mb-4">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Ödeme İlerlemesi</span>
              <span>{p.paidInstallments}/{p.installments} taksit · %{Math.round(progress)}</span>
            </div>
            <div className="h-2.5 rounded-full bg-secondary overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-400 transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
          {p.notes && <div className="mt-3 text-xs text-muted-foreground italic">{p.notes}</div>}
        </div>

        {/* Taksit Planı */}
        {p.payments.length > 0 && (
          <div className="rounded-2xl border bg-card p-4">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <Calendar className="size-4" /> Taksit Planı
            </h3>
            <div className="space-y-2.5">
              {p.payments.map((pay, i) => (
                <div key={i} className={`flex items-center gap-3 rounded-xl p-3 border ${pay.status === "odendi" ? "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800" : pay.status === "gecikti" ? "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800" : "bg-card"}`}>
                  <div className="flex items-center justify-center rounded-full size-7 text-xs font-bold bg-secondary">
                    {i + 1}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{formatDate(pay.date)}</div>
                    {pay.note && <div className="text-xs text-muted-foreground">{pay.note}</div>}
                  </div>
                  <div className="text-sm font-bold num">{formatTL(pay.amount)}</div>
                  {pay.status === "odendi"
                    ? <CheckCircle2 className="size-4 text-green-500" />
                    : pay.status === "gecikti"
                    ? <AlertCircle className="size-4 text-red-500" />
                    : (
                      <button type="button" disabled={saveStockNeed.isPending} onClick={() => void payInstallment(p.id, i)} className="text-xs rounded-lg bg-primary text-primary-foreground px-2.5 py-1 active:scale-95">
                        Öde
                      </button>
                    )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Alım Defteri</h1>
        <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4 mr-1" /> Yeni Alım</Button>
      </div>

      <section aria-labelledby="stock-needs-title" className="space-y-2 rounded-2xl border bg-card p-4">
        <h2 id="stock-needs-title" className="font-semibold">
          {t("Alış listesi · stok kritik seviyeleri")}
        </h2>
        {stockNeeds.isLoading || stockMovements.isLoading ? (
          <div
            className="h-16 animate-pulse rounded-xl bg-muted"
            aria-label={t("Alış listesi yükleniyor")}
          />
        ) : stockNeeds.isError || stockMovements.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {t("Alış listesi yüklenemedi.")}
          </p>
        ) : stockNeedRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("Stok ekranından buraya ürün ekleyebilirsiniz.")}
          </p>
        ) : (
          stockNeedRows.map((row) => (
            <article
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {String(row.payload.title ?? t("Malzeme"))}
                </p>
                <p className="text-xs text-muted-foreground">
                  {Number(row.payload.quantity ?? 0)}{" "}
                  {String(row.payload.unit ?? t("adet"))} · {t("tahmini")} {" "}
                  {formatTL(Number(row.payload.estimated_cost ?? 0))}
                </p>
              </div>
              {row.payload.status === "Alındı" ? (
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  {t(row.payload.inventory_item_id ? "Stoka işlendi" : "Alındı")}
                </span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  className="min-h-10"
                  disabled={saveStockNeed.isPending || saveStockMovement.isPending}
                  onClick={() => void markStockNeedPurchased(row)}
                >
                  <CheckCircle2 className="size-4" />
                  {t("Alındı · stoğa ekle")}
                </Button>
              )}
            </article>
          ))
        )}
      </section>

      {items.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-4 text-white">
          <div className="text-sm opacity-80 mb-1">Toplam Kalan Borç</div>
          <div className="text-3xl font-bold num">{formatTL(totalDebt)}</div>
          <div className="text-xs opacity-70 mt-1">{items.length} alım kaydı</div>
        </div>
      )}

      <div className="space-y-3">
        {items.map(item => {
          const progress = item.totalAmount > 0 ? (item.paidAmount / item.totalAmount) * 100 : 0;
          const remaining = item.totalAmount - item.paidAmount;
          return (
            <button type="button" key={item.id} onClick={() => { setSelected(item); setTab("detay"); }}
              className="w-full text-left rounded-2xl border bg-card p-4 active:scale-[0.98] transition-transform">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-orange-100 dark:bg-orange-900/30 p-2.5">
                  <ShoppingCart className="size-4 text-orange-600 dark:text-orange-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">{item.name}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{formatDate(item.date)} · {METHOD_LABELS[item.method]}</div>
                  <div className="mt-2.5">
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>{item.paidInstallments}/{item.installments} ödendi</span>
                      <span>%{Math.round(progress)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-400" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-muted-foreground">Toplam</div>
                  <div className="font-bold num text-sm">{formatTL(item.totalAmount)}</div>
                  {remaining > 0 && <div className="text-xs text-destructive num mt-0.5">Kalan: {formatTL(remaining)}</div>}
                </div>
              </div>
            </button>
          );
        })}
        {items.length === 0 && (
          <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
            Henüz alım kaydı yok.
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Yeni Alım Kaydı</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Ürün / Makine Adı *</Label><Input placeholder="Ürün veya makine adı" value={form.name ?? ""} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div><Label>Açıklama</Label><Textarea placeholder="Detaylı açıklama..." rows={2} value={form.description ?? ""} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
            <div><Label>Tedarikçi / Satıcı</Label><Input placeholder="Tedarikçi adı" value={form.supplier ?? ""} onChange={e => setForm(f => ({ ...f, supplier: e.target.value }))} /></div>
            <div><Label>Alım Tarihi</Label><Input type="date" value={form.date ?? todayISO()} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} /></div>
            <div><Label>Toplam Tutar (TL) *</Label><Input type="number" placeholder="0.00" value={form.totalAmount ?? ""} onChange={e => setForm(f => ({ ...f, totalAmount: Number(e.target.value) }))} /></div>
            <div><Label>Ödeme Yöntemi</Label>
              <Select value={form.method ?? "taksit"} onValueChange={v => setForm(f => ({ ...f, method: v as PaymentMethod }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(METHOD_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {(form.method === "taksit" || form.method === "leasing") && (
              <div><Label>Taksit Sayısı</Label><Input type="number" min={1} max={120} value={form.installments ?? 1} onChange={e => setForm(f => ({ ...f, installments: Number(e.target.value) }))} /></div>
            )}
            <div><Label>Notlar</Label><Textarea rows={2} placeholder="Ek notlar..." value={form.notes ?? ""} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
            <Button className="w-full" disabled={saveStockNeed.isPending} onClick={() => void save()}>Kaydet</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatBox({ label, value, color = "text-foreground" }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-xl bg-secondary p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`font-bold num mt-0.5 ${color}`}>{value}</div>
    </div>
  );
}
