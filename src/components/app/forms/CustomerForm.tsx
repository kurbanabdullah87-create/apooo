import { useEffect, useState, type ReactNode } from "react";
import { ContactRound, LockKeyhole, MapPin, Star } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useUpsert, type Customer } from "@/lib/data";
import { cn } from "@/lib/utils";
import { getPosition } from "@/lib/geo";
import { FormDrawer } from "./FormDrawer";
import { PlanUpgradeCTA } from "@/components/app/PlanUpgradeCTA";
import { z } from "zod";
import { useLanguage } from "@/lib/language";
import { findSensitiveText } from "@/lib/security/sensitiveText";
import { CUSTOMER_CREDIT_POLICIES, type CustomerCreditPolicy } from "@/lib/finance";

const creditPolicyLabels: Record<CustomerCreditPolicy, string> = {
  off: "Kapalı", warning: "Yalnız uyarı göster", manual: "Elle kilitle",
  limit: "Limit aşılınca kilitle", overdue: "Vade geçince kilitle", limit_or_overdue: "Limit veya vade aşılınca kilitle",
};

type DeviceContact = { name?: string[]; tel?: string[]; address?: string[] };
type DeviceContactsApi = { select: (properties: string[], options?: { multiple?: boolean }) => Promise<DeviceContact[]> };

type CustomerFormProps = { open: boolean; onOpenChange: (o: boolean) => void; customer?: Customer; trigger?: ReactNode; presentation?: "modal" | "page" };

export function CustomerForm({ open, onOpenChange, customer, trigger, presentation = "modal" }: CustomerFormProps) {
  const { t } = useLanguage();
  const [f, setF] = useState({ name: "", email: "", phone: "", address: "", notes: "", rating: 0, credit_limit: 0, payment_due_days: 15, is_blocked: false, credit_policy: "warning" as CustomerCreditPolicy, credit_allow_override: false, latitude: null as number | null, longitude: null as number | null });
  const normalizedPhone = f.phone.replace(/\D/g, "").replace(/^90/, "").replace(/^0/, "");
  const phoneValid = /^5\d{9}$/.test(normalizedPhone);
  const [locating, setLocating] = useState(false);
  const upsert = useUpsert("customers");
  const canUseCreditControls = true;

  async function importContact() {
    const contacts = (navigator as Navigator & { contacts?: DeviceContactsApi }).contacts;
    if (!contacts) { toast.error(t("Bu tarayıcı rehber seçimini desteklemiyor. Ad ve telefonu elle yazabilirsin.")); return; }
    try {
      const [contact] = await contacts.select(["name", "tel", "address"], { multiple: false });
      if (!contact) return;
      setF((current) => ({ ...current,
        name: (contact.name ?? []).filter(Boolean).join(" ").trim() || current.name,
        phone: (contact.tel ?? []).find((value) => value.trim())?.trim() || current.phone,
        address: (contact.address ?? []).find((value) => value.trim())?.trim() || current.address,
      }));
      toast.success(t("Rehber bilgileri forma aktarıldı."));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error(error instanceof Error ? `${t("Kişi seçilemedi")}: ${error.message}` : `${t("Kişi seçilemedi")}.`);
    }
  }

  useEffect(() => {
    if (open)
      setF({
        name: customer?.name ?? "",
        email: customer?.email ?? "",
        phone: customer?.phone ?? "",
        address: customer?.address ?? "",
        notes: customer?.notes ?? "",
        rating: customer?.rating ?? 0,
        credit_limit: Number(customer?.credit_limit ?? 0),
        payment_due_days: Number(customer?.payment_due_days ?? 15),
        is_blocked: Boolean(customer?.is_blocked),
        credit_policy: customer?.credit_policy ?? (customer?.is_blocked ? "manual" : "warning"),
        credit_allow_override: Boolean(customer?.credit_allow_override),
        latitude: customer?.latitude ?? null,
        longitude: customer?.longitude ?? null,
      });
  }, [open, customer]);

  return (
    <FormDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={t(customer ? "Müşteriyi düzenle" : "Yeni müşteri")}
      busy={upsert.isPending}
      trigger={trigger}
      presentation={presentation}
      onSubmit={() => {
        if (!f.name.trim() || f.name.trim().length > 160) { toast.error(t("Müşteri adı 1–160 karakter olmalıdır.")); return; }
        const sensitive = findSensitiveText(f.notes);
        if (sensitive.length && !window.confirm(`${sensitive.join(" veya ")} müşteri notlarına kaydedilmek üzere. Kart bilgilerini uygulamada saklamayın. Yine de kaydedilsin mi?`)) return;
        const email = f.email.trim() ? z.string().trim().max(254).email().safeParse(f.email) : null;
        if (email && !email.success) { toast.error(t("Geçerli bir e-posta adresi girin.")); return; }
        upsert.mutate(
          {
            id: customer?.id,
            name: f.name.trim(),
            email: email?.success ? email.data.toLowerCase() : null,
            phone: f.phone.trim() || null,
            address: f.address.trim() || null,
            notes: f.notes.trim() || null,
            rating: f.rating || null,
            ...(canUseCreditControls ? { credit_limit: f.credit_limit, payment_due_days: f.payment_due_days,
              credit_policy: f.credit_policy, credit_allow_override: f.credit_allow_override,
              is_blocked: !["off", "warning"].includes(f.credit_policy) && f.is_blocked } : {}),
            latitude: f.latitude,
            longitude: f.longitude,
          },
          { onSuccess: () => onOpenChange(false) },
        );
      }}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2"><Label>{t("Ad Soyad / Firma")}</Label><Button type="button" variant="outline" size="sm" onClick={() => void importContact()}><ContactRound className="size-4"/>{t("Rehberden al")}</Button></div>
        <Input className="h-12" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>{t("E-posta Adresi (isteğe bağlı)")}</Label>
        <Input className="h-12" type="email" inputMode="email" autoComplete="email" maxLength={254} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>{t("Telefon")}</Label>
        <div className="relative"><Input className={`h-12 ${phoneValid ? "pr-11" : ""}`} type="tel" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />{phoneValid && <span aria-label="Telefon numarası geçerli" className="customer-phone-valid absolute right-3 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-full bg-emerald-500/15 text-emerald-600">✓</span>}</div>
      </div>
      {canUseCreditControls ? <div className="space-y-2">
      <div className="space-y-3 rounded-xl border p-3">
        <Label htmlFor="customer-credit-policy">Cari kilit kuralı</Label>
        <select id="customer-credit-policy" className="min-h-12 w-full rounded-xl border bg-background px-3 text-sm" value={f.credit_policy} onChange={e => setF({ ...f, credit_policy: e.target.value as CustomerCreditPolicy })}>
          {CUSTOMER_CREDIT_POLICIES.map(policy => <option key={policy} value={policy}>{t(creditPolicyLabels[policy])}</option>)}
        </select>
        <p className="text-xs text-muted-foreground">Yalnız uyarı seçilirse iş ve randevu kaydı engellenmez. Limit 0 ise limit kilidi uygulanmaz.</p>
        {!["off", "warning"].includes(f.credit_policy) && <>
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={f.is_blocked} onChange={e => setF({ ...f, is_blocked: e.target.checked })}/>Müşteriyi şimdi elle kilitle</label>
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={f.credit_allow_override} onChange={e => setF({ ...f, credit_allow_override: e.target.checked })}/>Usta gerekçe yazarak istisna yapabilsin</label>
        </>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2"><Label htmlFor="customer-credit-limit">{t("Kredi limiti (₺)")}</Label><Input id="customer-credit-limit" type="number" min="0" step="0.01" inputMode="decimal" value={f.credit_limit} onChange={(e) => setF({ ...f, credit_limit: Number(e.target.value) })}/></div>
        <div className="space-y-2"><Label htmlFor="customer-due-days">{t("Ödeme vadesi (gün)")}</Label><Input id="customer-due-days" type="number" min="0" max="3650" value={f.payment_due_days} onChange={(e) => setF({ ...f, payment_due_days: Number(e.target.value) })}/></div>
      </div>
      </div> : <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3"><div className="flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole className="size-4 shrink-0 text-amber-600"/>Kredi limiti, vade ve cari bloke</div><PlanUpgradeCTA compact/></div>}
      <div className="space-y-2 rounded-xl border p-3"><div className="flex items-center justify-between gap-2"><div><p className="text-sm font-medium">Kayıtlı konum</p><p className="text-xs text-muted-foreground">{f.latitude != null && f.longitude != null ? `${f.latitude}, ${f.longitude}` : "Henüz konum kaydedilmedi"}</p></div><Button type="button" variant="secondary" size="sm" disabled={locating} onClick={async () => { setLocating(true); try { const p = await getPosition(); setF((v) => ({ ...v, latitude: p.lat, longitude: p.lng })); toast.success("Müşteri konumu kaydedildi"); } catch (e) { toast.error(e instanceof Error ? e.message : "Konum alınamadı"); } finally { setLocating(false); } }}><MapPin/>{locating ? "Bulunuyor…" : "Mevcut konum"}</Button></div></div>
      <div className="space-y-2">
        <Label>{t("Adres")}</Label>
        <Textarea value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label>{t("Gizli puan (sadece sen görürsün)")}</Label>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} onClick={() => setF({ ...f, rating: f.rating === n ? 0 : n })} aria-label={`${n} yıldız`}>
              <Star className={cn("size-8", n <= f.rating ? "fill-warning text-warning" : "text-muted-foreground")} />
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Label>{t("Not")}</Label>
        <Textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </div>
    </FormDrawer>
  );
}
