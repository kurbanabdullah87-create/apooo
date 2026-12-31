import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type Setting = { title: string | null; hire_date: string | null; end_date: string | null; pay_type: string; pay_rate: number | null;
  currency: string; standard_hours: number; annual_leave_days: number | null; payroll_day: number | null;
  sgk_status: string; sgk_start: string | null; sgk_reminder: string | null };
type Draft = { [K in keyof Setting]: string };
const defaults: Draft = { title: "", hire_date: "", end_date: "", pay_type: "daily", pay_rate: "", currency: "TRY",
  standard_hours: "8", annual_leave_days: "", payroll_day: "", sgk_status: "unrecorded", sgk_start: "", sgk_reminder: "" };
function toDraft(row: Setting | null | undefined): Draft {
  if (!row) return defaults;
  return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, String(row[key as keyof Setting] ?? value)])) as Draft;
}
const schema = z.object({
  title: z.string().max(100), hire_date: z.string(), end_date: z.string(),
  pay_type: z.enum(["daily", "hourly"]), pay_rate: z.number().positive().max(99999999999999).nullable(),
  currency: z.enum(["TRY", "USD", "EUR", "GBP"]), standard_hours: z.number().positive().max(24),
  annual_leave_days: z.number().min(0).max(366).nullable(), payroll_day: z.number().int().min(1).max(28).nullable(),
  sgk_status: z.enum(["unrecorded", "active", "ended"]), sgk_start: z.string(), sgk_reminder: z.string(),
}).refine(v => !v.hire_date || !v.end_date || v.end_date >= v.hire_date);
export function StaffSettingsForm({ workerId }: { workerId: string }) {
  const client = useQueryClient();
  const key = ["staff-settings", workerId];
  const query = useQuery({ queryKey: key, staleTime: 60_000, queryFn: async () => {
    const { data, error } = await supabase.from("staff_employment_settings").select("*").eq("worker_id", workerId).maybeSingle();
    if (error) throw error;
    return data;
  } });
  const [draft, setDraft] = useState<Draft | null>(null);
  const form = draft ?? toDraft(query.data);
  const update = (field: keyof Draft, value: string) => setDraft({ ...form, [field]: value });
  const save = useMutation({ mutationFn: async () => {
    const optional = (v: string) => v.trim() === "" ? null : Number(v);
    const parsed = schema.safeParse({ ...form, pay_rate: optional(form.pay_rate), standard_hours: Number(form.standard_hours),
      annual_leave_days: optional(form.annual_leave_days), payroll_day: optional(form.payroll_day) });
    if (!parsed.success) throw new Error("Ücret, gün ve tarih bilgilerini kontrol edin.");
    const v = parsed.data;
    const { data, error } = await supabase.from("staff_employment_settings").upsert({
      ...v, worker_id: workerId, title: v.title.trim() || null, hire_date: v.hire_date || null, end_date: v.end_date || null,
      sgk_start: v.sgk_start || null, sgk_reminder: v.sgk_reminder || null, updated_at: new Date().toISOString(),
    }).select("*").single();
    if (error) throw new Error("Çalışan ayarları kaydedilemedi.");
    return data;
  }, onSuccess: data => { client.setQueryData(key, data); void client.invalidateQueries({ queryKey: ["staff-settings-list"] }); setDraft(null); toast.success("Çalışan ayarları kaydedildi."); },
  onError: error => toast.error(error.message) });
  const field = (id: keyof Draft, label: string, type: string, extra?: { min?: number; max?: number; step?: string }) =>
    <div className="space-y-1" key={id}><Label htmlFor={"staff-setting-" + id}>{label}</Label>
      <Input id={"staff-setting-" + id} type={type} value={form[id]} onChange={e => update(id, e.target.value)} {...extra}/></div>;
  const select = (id: keyof Draft, label: string, options: Record<string, string>) => <div className="space-y-1">
    <Label htmlFor={"staff-setting-" + id}>{label}</Label>
    <select id={"staff-setting-" + id} className="min-h-12 w-full rounded-xl border bg-background px-3 text-sm"
      value={form[id]} onChange={e => update(id, e.target.value)}>{Object.entries(options).map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select></div>;
  return <details className="rounded-2xl border bg-card p-4">
    <summary className="cursor-pointer font-semibold">Ücret, izin ve SGK ayarları</summary>
    {query.isLoading ? <p role="status" className="mt-3 text-sm">Ayarlar yükleniyor…</p> : query.isError ?
      <p role="alert" className="mt-3 text-sm">Ayarlar alınamadı. <button className="underline" onClick={() => void query.refetch()}>Yeniden dene</button></p> :
      <form className="mt-4 space-y-4" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("title", "Görev / unvan", "text")}
          {field("hire_date", "İşe giriş tarihi", "date")}{field("end_date", "İşten ayrılış tarihi", "date")}
          {select("pay_type", "Ücret türü", { daily: "Günlük", hourly: "Saatlik" })}
          {field("pay_rate", form.pay_type === "hourly" ? "Saat ücreti" : "Günlük ücret", "number", { min: 0.01, step: "0.01" })}
          {select("currency", "Para birimi", { TRY: "TRY", USD: "USD", EUR: "EUR", GBP: "GBP" })}
          {field("standard_hours", "Günlük standart saat", "number", { min: 0.25, max: 24, step: "0.25" })}
          {field("annual_leave_days", "Yıllık izin hakkı (elle)", "number", { min: 0, max: 366, step: "0.5" })}
          {field("payroll_day", "Ödeme günü (ayın 1–28'i)", "number", { min: 1, max: 28, step: "1" })}
          {select("sgk_status", "SGK takip durumu", { unrecorded: "Belirtilmedi", active: "Aktif", ended: "Sona erdi" })}
          {field("sgk_start", "SGK başlangıç tarihi", "date")}{field("sgk_reminder", "SGK kontrol tarihi", "date")}
        </div>
        <p className="text-xs text-muted-foreground">Ücret ayarı yeni kayıtlara öneri olarak gelir. SGK bilgileri elle takip edilir; resmî bildirim gönderilmez.</p>
        <div className="flex gap-2"><Button disabled={!draft || save.isPending} type="submit">Ayarları kaydet</Button>
          <Button type="button" variant="outline" disabled={!draft} onClick={() => setDraft(null)}>Vazgeç</Button></div>
      </form>}
  </details>;
}
