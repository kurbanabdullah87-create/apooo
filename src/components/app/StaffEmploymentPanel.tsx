import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ClipboardCheck, FileText, Wallet } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useRecords } from "@/lib/work";
import { paymentRows, paymentTotals } from "@/lib/apprentice-payments";
import { todayISO } from "@/lib/finance";
import type { Apprentice } from "@/lib/team.functions";
import { StaffSettingsForm } from "@/components/app/StaffSettingsForm";

const categories = {
  leave: { annual: "Yıllık izin", paid: "Ücretli izin", unpaid: "Ücretsiz izin", medical: "Raporlu gün", other: "Diğer izin" },
  absence: { unexcused: "Mazeretsiz devamsızlık", excused: "Mazeretli devamsızlık", other: "Diğer" },
  sgk: { monthly: "Aylık SGK", entry: "İşe giriş", exit: "İşten ayrılış" },
};
type Kind = keyof typeof categories;
const statuses = { planned: "Bekliyor", confirmed: "Onaylandı", reported: "Bildirildi", cancelled: "İptal" };
const requestStatuses: Record<string, string> = { pending: "Bekliyor", approved: "Onaylandı", rejected: "Reddedildi", cancelled: "İptal" };
const kinds = { leave: "İzin", absence: "Devamsızlık", sgk: "SGK" };
const schema = z.object({
  kind: z.enum(["leave", "absence", "sgk"]), category: z.string(),
  start_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), end_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["planned", "confirmed", "reported", "cancelled"]),
  reference: z.string().max(80), note: z.string().max(500),
  premium_days: z.number().int().min(0).max(30).nullable(),
  missing_days: z.number().int().min(0).max(30).nullable(),
  gross_amount: z.number().finite().min(0).max(99999999999999).nullable(),
}).refine(v => v.end_on >= v.start_on && v.category in categories[v.kind], "Tarihleri ve kayıt türünü kontrol edin.");
type Form = z.infer<typeof schema>;
const initial = (): Form => ({ kind: "leave", category: "annual", start_on: todayISO(), end_on: todayISO(),
  status: "planned", reference: "", note: "", premium_days: null, missing_days: null, gross_amount: null });
const selectClass = "min-h-12 w-full rounded-xl border bg-background px-3 text-sm";
const money = (n: number, currency: string) => new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(n);
const dateLabel = (s: string) => s.split("-").reverse().join(".");
function monthEnd(month: string) {
  const [y = 2000, m = 1] = month.split("-").map(Number);
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
}

export function StaffEmploymentPanel({ member }: { member: Apprentice }) {
  const client = useQueryClient();
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [form, setForm] = useState<Form>(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const key = ["staff-employment", member.id];
  const events = useQuery({ queryKey: [...key, month], staleTime: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from("staff_employment_events").select("*")
      .eq("worker_id", member.id).lte("start_on", monthEnd(month)).gte("end_on", month + "-01")
      .order("start_on", { ascending: false });
    if (error) throw error;
    return data;
  } });
  const requestsKey = ["staff-leave-requests", member.id];
  const requests = useQuery({ queryKey: requestsKey, staleTime: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from("staff_leave_requests")
      .select("id,request_type,start_on,end_on,status").eq("applicant_id", member.id)
      .order("created_at", { ascending: false }).limit(50);
    if (error) throw error;
    return data;
  } });
  const review = useMutation({ mutationFn: async ({ id, decision }: { id: string; decision: "approved" | "rejected" }) => {
    const { data, error } = await supabase.rpc("review_staff_leave", { request_id: id, decision });
    if (error || !data) throw new Error("Talep güncellenemedi. Listeyi yenileyin.");
  }, onSuccess: () => { void client.invalidateQueries({ queryKey: requestsKey }); toast.success("İzin talebi güncellendi."); },
    onError: error => toast.error(error.message) });
  const payroll = useRecords("payroll"), advances = useRecords("advance"), payments = useRecords("payment");
  const records = [...(payroll.data ?? []).map(r => ({ ...r, kind: "payroll" as const })),
    ...(advances.data ?? []).map(r => ({ ...r, kind: "advance" as const })),
    ...(payments.data ?? []).map(r => ({ ...r, kind: "payment" as const }))]
    .filter(r => r.worker_id === member.id || (!r.worker_id && r.owner_id === member.id));
  const totals = paymentTotals(paymentRows(records, month));
  const visible = (events.data ?? []).filter(e => e.start_on.slice(0, 7) <= month && e.end_on.slice(0, 7) >= month);
  const days = Array.from({ length: Number(monthEnd(month).slice(-2)) }, (_, i) => month + "-" + String(i + 1).padStart(2, "0"));
  const dayCount = (kind: Kind) => days.filter(day => visible.some(e =>
    e.kind === kind && e.status !== "cancelled" && e.start_on <= day && e.end_on >= day)).length;
  const save = useMutation({ mutationFn: async () => {
    const result = schema.safeParse(form);
    if (!result.success) throw new Error("Tarih, gün ve tutar bilgilerini kontrol edin.");
    const monthly = form.kind === "sgk" && form.category === "monthly";
    const period = form.start_on.slice(0, 7);
    const value = { ...result.data, ...(monthly ? { start_on: period + "-01", end_on: monthEnd(period) } : {}), worker_id: member.id,
      reference: form.reference.trim() || null, note: form.note.trim() || null };
    const response = editing
      ? await supabase.from("staff_employment_events").update(value).eq("id", editing).eq("worker_id", member.id).select("id").single()
      : await supabase.from("staff_employment_events").insert(value).select("id").single();
    if (response.error) throw new Error(response.error.code === "23505"
      ? "Bu ay için SGK kaydı zaten var." : "Kayıt kaydedilemedi. Yetkinizi ve bağlantınızı kontrol edin.");
  }, onSuccess: () => {
    void client.invalidateQueries({ queryKey: key }); setShowForm(false); setEditing(null); setForm(initial());
    toast.success("Çalışan kaydı kaydedildi.");
  }, onError: (error) => toast.error(error.message) });
  const openNew = (kind: Kind) => {
    const start = month + "-01";
    setForm({ ...initial(), kind, category: kind === "leave" ? "annual" : kind === "absence" ? "unexcused" : "monthly",
      start_on: start, end_on: kind === "sgk" ? monthEnd(month) : start });
    setEditing(null); setShowForm(true);
  };
  return <section className="space-y-4">
    <header className="rounded-2xl border border-primary/25 bg-primary/5 p-4">
      <p className="text-xs font-semibold text-primary">Çalışan dosyası</p>
      <h2 className="mt-1 text-xl font-bold">{member.name || member.username}</h2>
      <p className="text-sm text-muted-foreground">Ücret, izin, devamsızlık ve SGK kayıtları</p>
      <div className="mt-3 flex items-center gap-3"><Label htmlFor="staff-month">Dönem</Label>
        <Input id="staff-month" type="month" value={month} onChange={e => { if (e.target.value) setMonth(e.target.value); }} className="w-auto"/></div>
    </header>
    <StaffSettingsForm key={member.id} workerId={member.id}/>
    <div className="rounded-2xl border bg-card p-4">
      <h3 className="flex items-center gap-2 font-semibold"><Wallet className="size-5 text-primary"/>Dönem ücret özeti</h3>
      {[payroll, advances, payments].some(q => q.isLoading) ? <p role="status">Yükleniyor…</p> :
       [payroll, advances, payments].some(q => q.isError) ? <p role="alert">Ücret kayıtları alınamadı.</p> :
       !totals.size ? <p className="mt-2 text-sm text-muted-foreground">Bu dönemde ücret kaydı yok.</p> :
       [...totals].map(([currency, t]) => <div key={currency} className="mt-3 grid grid-cols-2 gap-2">
         {[["Hak ediş", t.earned], ["Avans", t.advance], ["Ödeme", t.paid], ["Kalan", t.earned - t.advance - t.paid]].map(([label, value]) =>
           <div key={String(label)} className="rounded-xl bg-muted/50 p-3"><p className="text-xs text-muted-foreground">{label}</p>
             <p className="break-words font-semibold tabular-nums">{money(Number(value), currency)}</p></div>)}
       </div>)}
    </div>
    <div className="grid grid-cols-3 gap-2">{(["leave", "absence", "sgk"] as Kind[]).map(kind =>
      <Button key={kind} variant="outline" className="min-h-12 whitespace-normal" onClick={() => openNew(kind)}>+ {kinds[kind]}</Button>)}</div>
    {requests.isError ? <p role="alert" className="text-sm text-destructive">İzin talepleri alınamadı.</p> :
      Boolean(requests.data?.length) && <div className="space-y-2 rounded-2xl border bg-card p-4">
        <h3 className="font-semibold">İzin talepleri</h3>
        {requests.data?.map(r => <div key={r.id} className="space-y-2 border-t pt-2 text-sm">
          <p>{r.request_type === "medical" ? "Rapor talebi" : "İzin talebi"} · {dateLabel(r.start_on)} – {dateLabel(r.end_on)}</p>
          <p className="text-xs text-muted-foreground">{requestStatuses[r.status] ?? r.status}</p>
          {r.status === "pending" && <div className="flex gap-2">
            <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ id: r.id, decision: "approved" })}>Onayla</Button>
            <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => review.mutate({ id: r.id, decision: "rejected" })}>Reddet</Button>
          </div>}
        </div>)}
      </div>}
    {!events.isLoading && !events.isError && <div className="grid grid-cols-2 gap-2">
      {[["İzin günü", dayCount("leave")], ["Devamsızlık günü", dayCount("absence")]].map(([label, count]) =>
        <div key={String(label)} className="rounded-xl border bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-xl font-semibold">{count}</p></div>)}
      <p className="col-span-2 text-xs text-muted-foreground">Takvim günü sayısıdır. Bekleyen kayıtlar dahildir, iptaller hariçtir.</p>
    </div>}
    {showForm && <form className="space-y-3 rounded-2xl border bg-card p-4" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
      <h3 className="font-semibold">{editing ? "Kaydı düzenle" : `${kinds[form.kind]} kaydı`}</h3>
      <div className="space-y-1"><Label htmlFor="staff-category">Tür</Label><select id="staff-category" className={selectClass} value={form.category}
        onChange={e => setForm({ ...form, category: e.target.value })}>
        {Object.entries(categories[form.kind]).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label htmlFor="staff-start">Başlangıç</Label><Input id="staff-start" type="date" required value={form.start_on}
          onChange={e => setForm({ ...form, start_on: e.target.value })}/></div>
        <div className="space-y-1"><Label htmlFor="staff-end">Bitiş</Label><Input id="staff-end" type="date" required min={form.start_on} value={form.end_on}
          onChange={e => setForm({ ...form, end_on: e.target.value })}/></div>
      </div>
      <div className="space-y-1"><Label htmlFor="staff-status">Durum</Label><select id="staff-status" className={selectClass} value={form.status}
        onChange={e => setForm({ ...form, status: e.target.value as Form["status"] })}>
        {Object.entries(statuses).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></div>
      {form.kind === "sgk" && <>
        {form.category === "monthly" && <div className="grid gap-2 sm:grid-cols-2">
          {(["premium_days", "missing_days", "gross_amount"] as const).map((field, i) => <div key={field} className="space-y-1">
            <Label htmlFor={field}>{["Prim günü", "Eksik gün", "Prime esas kazanç (TL)"][i]}</Label>
            <Input id={field} type="number" min={0} max={field === "gross_amount" ? undefined : 30} step={field === "gross_amount" ? "0.01" : "1"}
              value={form[field] ?? ""} onChange={e => setForm({ ...form, [field]: e.target.value === "" ? null : Number(e.target.value) })}/></div>)}
        </div>}
        <div className="space-y-1"><Label htmlFor="staff-ref">Bildirim referansı</Label><Input id="staff-ref" maxLength={80} value={form.reference}
          onChange={e => setForm({ ...form, reference: e.target.value })}/></div>
        <p className="text-xs text-muted-foreground">Bu kayıt takip içindir. Resmî bildirimi ve prim tutarını SGK sisteminde doğrulayın.</p>
      </>}
      <div className="space-y-1"><Label htmlFor="staff-note">Not (isteğe bağlı)</Label><Input id="staff-note" maxLength={500} value={form.note}
        onChange={e => setForm({ ...form, note: e.target.value })}/></div>
      <div className="flex gap-2"><Button type="submit" disabled={save.isPending}>Kaydet</Button>
        <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Vazgeç</Button></div>
    </form>}
    <div className="space-y-2"><h3 className="flex items-center gap-2 font-semibold"><ClipboardCheck className="size-5 text-primary"/>Dönem kayıtları</h3>
      {events.isLoading ? <p role="status">Yükleniyor…</p> : events.isError ? <p role="alert">Kayıtlar alınamadı. <button className="underline" onClick={() => void events.refetch()}>Yeniden dene</button></p> :
       !visible.length ? <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Bu ay için izin, devamsızlık veya SGK kaydı yok.</p> :
       visible.map(e => <article key={e.id} className="space-y-2 rounded-xl border bg-card p-3">
         <div className="flex items-start justify-between gap-2"><p className="flex items-center gap-2 font-medium">
           {e.kind === "sgk" ? <FileText className="size-4 text-primary"/> : <CalendarDays className="size-4 text-primary"/>}
           {kinds[e.kind as Kind]} · {(categories[e.kind as Kind] as Record<string, string>)[e.category]}</p>
           <span className="rounded-full bg-muted px-2 py-1 text-xs">{statuses[e.status as keyof typeof statuses]}</span></div>
         <p className="text-sm text-muted-foreground">{dateLabel(e.start_on)} – {dateLabel(e.end_on)}</p>
         {e.kind === "sgk" && <p className="text-xs">Prim günü {e.premium_days ?? "—"} · Eksik gün {e.missing_days ?? "—"} · Kazanç {e.gross_amount == null ? "—" : money(e.gross_amount, "TRY")}</p>}
         {e.reference && <p className="text-xs">Referans: {e.reference}</p>}{e.note && <p className="break-words text-sm">{e.note}</p>}
         <Button variant="outline" size="sm" onClick={() => { setEditing(e.id); setForm({
           kind: e.kind as Kind, category: e.category, start_on: e.start_on, end_on: e.end_on,
           status: e.status as Form["status"], reference: e.reference ?? "", note: e.note ?? "",
           premium_days: e.premium_days, missing_days: e.missing_days, gross_amount: e.gross_amount,
         }); setShowForm(true); }}>Düzenle</Button>
       </article>)}
    </div>
  </section>;
}
