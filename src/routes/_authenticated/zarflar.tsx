import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useExpenses } from "@/lib/data";
import { EXPENSE_LABELS, formatTL, monthKey, todayISO, type ExpenseCategory } from "@/lib/finance";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { useMe } from "@/hooks/use-me";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/work";

type EnvelopeFields = { category: string; monthly_limit: number; carry_over: boolean };
type Envelope = EnvelopeFields & { id: string; owner_id: string; profile_id: string; created_at: string; updated_at: string };
type EnvelopeDatabase = { public: {
  Tables: { budget_envelopes: {
    Row: Envelope;
    Insert: EnvelopeFields & { profile_id: string };
    Update: Partial<EnvelopeFields>;
    Relationships: [];
  } };
  Views: Record<never, never>;
  Functions: Record<never, never>;
} };
const budgets = (supabase as unknown as SupabaseClient<EnvelopeDatabase>);
const categories = Object.entries(EXPENSE_LABELS) as [ExpenseCategory, string][];

export const Route = createFileRoute("/_authenticated/zarflar")({
  head: () => pageHead("Bütçe zarfları", "Gider kategorileri için aylık limit ve devir."),
  component: EnvelopesPage,
});

function EnvelopesPage() {
  const profile = useBusinessProfile();
  const me = useMe();
  if (profile.loading || me.isLoading) return <div className="shimmer-skeleton h-32 rounded-xl" aria-label="Profil yükleniyor"/>;
  if (!profile.activeProfileId || !me.data?.id) return <p className="rounded-2xl border bg-card p-4">Bütçe zarfları için etkin bir iş profili seçin.</p>;
  return <ProfileEnvelopes key={me.data.id + ":" + profile.activeProfileId} ownerId={me.data.id} profileId={profile.activeProfileId}/>;
}

function previousMonths(start: string, until: string) {
  const [year, month] = start.split("-").map(Number);
  const cursor = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, 1));
  const months: string[] = [];
  while (Number.isFinite(cursor.valueOf()) && cursor.toISOString().slice(0, 7) < until) {
    months.push(cursor.toISOString().slice(0, 7));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return months;
}

function ProfileEnvelopes({ ownerId, profileId }: { ownerId: string; profileId: string }) {
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [editing, setEditing] = useState<Envelope | null>(null);
  const expenses = useExpenses();
  const qc = useQueryClient();
  const key = ["budget-envelopes", ownerId, profileId] as const;
  const envelopeQuery = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const { data, error } = await budgets.from("budget_envelopes").select("*")
        .eq("owner_id", ownerId).eq("profile_id", profileId).order("category").abortSignal(signal);
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async ({ id, fields }: { id?: string; fields: EnvelopeFields }) => {
      const request = id
        ? budgets.from("budget_envelopes").update(fields).eq("id", id).eq("owner_id", ownerId).eq("profile_id", profileId)
        : budgets.from("budget_envelopes").insert({ ...fields, profile_id: profileId });
      const { data, error } = await request.select("id").maybeSingle();
      if (error?.code === "23505") throw new Error("Bu kategori için zaten bir bütçe zarfı var.");
      if (error || !data) throw new Error(error?.message ?? "Bütçe zarfı kaydedilemedi.");
    },
    onSuccess: () => { setEditing(null); void qc.invalidateQueries({ queryKey: key }); toast.success("Bütçe zarfı kaydedildi."); },
    onError: (error: Error) => toast.error(error.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await budgets.from("budget_envelopes").delete()
        .eq("id", id).eq("owner_id", ownerId).eq("profile_id", profileId).select("id").maybeSingle();
      if (error || !data) throw new Error(error?.message ?? "Bütçe zarfı silinemedi.");
    },
    onSuccess: () => { setEditing(null); void qc.invalidateQueries({ queryKey: key }); toast.success("Bütçe zarfı silindi."); },
    onError: (error: Error) => toast.error(error.message),
  });

  const byMonth = new Map<string, Map<string, number>>();
  for (const expense of expenses.data ?? []) {
    const period = expense.occurred_on.slice(0, 7);
    const spending = byMonth.get(period) ?? new Map<string, number>();
    spending.set(expense.category, (spending.get(expense.category) ?? 0) + Math.round(Number(expense.amount) * 100));
    byMonth.set(period, spending);
  }
  const rows = envelopeQuery.data ?? [];
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const category = String(values.get("category") ?? "");
    const monthlyLimit = Number(values.get("limit"));
    if (!categories.some(([key]) => key === category) || !Number.isFinite(monthlyLimit) || monthlyLimit < 0 || monthlyLimit > 9_999_999_999.99) {
      toast.error("Geçerli bir kategori ve aylık limit girin.");
      return;
    }
    save.mutate({
      ...(editing ? { id: editing.id } : {}),
      fields: { category, monthly_limit: Math.round(monthlyLimit * 100) / 100, carry_over: values.has("carry") },
    }, { onSuccess: () => form.reset() });
  };

  return <main className="mx-auto max-w-4xl space-y-4 pb-8">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-3xl font-bold">Bütçe zarfları</h1>
      <div><Label htmlFor="envelope-month">Ay</Label><Input id="envelope-month" type="month" value={month} onChange={(event) => { if (event.target.value) setMonth(event.target.value); }}/></div>
    </header>
    <form key={editing?.id ?? "new"} onSubmit={submit} className="grid items-end gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
      <div><Label htmlFor="envelope-category">Kategori</Label>
        <select id="envelope-category" name="category" required defaultValue={editing?.category ?? ""} className="block min-h-10 w-full rounded-lg border bg-background px-2 text-sm">
          <option value="" disabled>Kategori seçin</option>
          {categories.map(([value, label]) => <option key={value} value={value} disabled={rows.some((row) => row.category === value && row.id !== editing?.id)}>{label}</option>)}
        </select>
      </div>
      <div><Label htmlFor="envelope-limit">Aylık limit (₺)</Label><Input id="envelope-limit" name="limit" type="number" min="0" max="9999999999.99" step="0.01" required defaultValue={editing?.monthly_limit ?? ""}/></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="carry" defaultChecked={editing?.carry_over ?? false}/>Kullanılmayan tutarı devret</label>
      <div className="flex justify-end gap-2">
        {editing && <Button type="button" variant="outline" onClick={() => setEditing(null)}>Vazgeç</Button>}
        <Button type="submit" disabled={save.isPending}>{editing ? "Değişikliği kaydet" : "Zarf ekle"}</Button>
      </div>
    </form>
    {envelopeQuery.isError || expenses.isError ? <p role="alert" className="text-destructive">{envelopeQuery.error?.message ?? "Gider kayıtları yüklenemedi."}</p>
      : envelopeQuery.isLoading || expenses.isLoading ? <div className="shimmer-skeleton h-24 rounded-xl" aria-label="Zarflar yükleniyor"/>
      : rows.length === 0 ? <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">Henüz bütçe zarfı yok.</p>
      : <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{rows.map((row) => {
        const limit = Math.round(Number(row.monthly_limit) * 100);
        const carry = row.carry_over ? previousMonths(row.created_at.slice(0, 7), month).reduce(
          (remaining, period) => Math.max(0, remaining + limit - (byMonth.get(period)?.get(row.category) ?? 0)), 0,
        ) : 0;
        const available = limit + carry;
        const spent = byMonth.get(month)?.get(row.category) ?? 0;
        const ratio = available > 0 ? spent / available * 100 : spent > 0 ? 100 : 0;
        const over = spent > available;
        const label = EXPENSE_LABELS[row.category as ExpenseCategory] ?? row.category;
        const progress = Math.min(100, Math.max(0, ratio));
        return <li key={row.id} className="space-y-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-xl font-bold">{label}</h2><p className="text-xs text-muted-foreground">Limit {formatTL(limit / 100)}{row.carry_over ? " · Devir " + formatTL(carry / 100) : ""}</p></div>
            <p className={"ml-auto text-right text-sm font-bold tabular-nums " + (over ? "text-destructive" : "text-foreground")}>Kalan {formatTL((available - spent) / 100)}</p>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={label + " harcama oranı"} aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={formatTL(spent / 100) + " / " + formatTL(available / 100)}>
            <div className={"h-full rounded-full " + (over ? "bg-destructive" : ratio > 80 ? "bg-warning" : "bg-primary")} style={{ width: progress + "%" }}/>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground tabular-nums">{formatTL(spent / 100)} harcandı · {formatTL(available / 100)} kullanılabilir</span>
            <div className="flex gap-2"><Button type="button" variant="outline" size="sm" onClick={() => setEditing(row)}>Düzenle</Button>
              <Button type="button" variant="ghost" size="sm" className="text-destructive" disabled={remove.isPending} onClick={() => { if (window.confirm(label + " zarfı silinsin mi?")) remove.mutate(row.id); }}>Sil</Button>
            </div>
          </div>
        </li>;
      })}</ul>}
  </main>;
}
