import { useEffect, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { useLanguage } from "@/lib/language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseSavingsAmount, type SavingsMovement } from "@/lib/savings-goals";
import type { WorkRecord } from "@/lib/work";

const db = supabase as unknown as SupabaseClient;
type Rule = { id: string; goal_id: string; step_minor: number; enabled: boolean };
type Roundup = { goal_id: string; amount_minor: number; created_at: string };

export function useSavingsRoundups() {
  const me = useMe();
  const { activeProfileId } = useBusinessProfile();
  const owner = me.data?.id;
  const profile = activeProfileId || null;
  const qc = useQueryClient();
  const key = ["savings-roundups", owner, profile];
  const query = useQuery({
    queryKey: key, enabled: !!owner, refetchOnMount: "always",
    queryFn: async () => {
      const ruleQuery = db.from("savings_roundup_rules").select("id,goal_id,step_minor,enabled").eq("owner_id", owner!);
      const entryQuery = db.from("savings_roundups").select("goal_id,amount_minor,created_at").eq("owner_id", owner!);
      const [rules, entries] = await Promise.all([
        (profile ? ruleQuery.eq("profile_id", profile) : ruleQuery.is("profile_id", null)).maybeSingle(),
        profile ? entryQuery.eq("profile_id", profile) : entryQuery.is("profile_id", null),
      ]);
      if (rules.error) throw rules.error;
      if (entries.error) throw entries.error;
      return { rule: rules.data as Rule | null, entries: entries.data as Roundup[] };
    },
  });
  useEffect(() => {
    const refresh = () => { void qc.invalidateQueries({ queryKey: ["savings-roundups"] }); };
    window.addEventListener("saha-synced", refresh);
    return () => window.removeEventListener("saha-synced", refresh);
  }, [qc]);
  const movements: SavingsMovement[] = (query.data?.entries || []).filter(r => Number(r.amount_minor) > 0).map(r => ({
    goalId: r.goal_id, amountMinor: Number(r.amount_minor), direction: "deposit", createdAt: r.created_at,
  }));
  return { query, profile, key, movements, ready: !!owner };
}

export function SavingsRoundupSettings({ goals, state }: { goals: WorkRecord[]; state: ReturnType<typeof useSavingsRoundups> }) {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const rule = state.query.data?.rule;
  const eligible = goals.filter(g => g.payload.currency === "TRY");
  const save = useMutation({
    mutationFn: async (fields: { goal_id: string; step_minor: number; enabled: boolean }) => {
      const result = rule
        ? await db.from("savings_roundup_rules").update(fields).eq("id", rule.id)
        : await db.from("savings_roundup_rules").insert({ ...fields, profile_id: state.profile });
      if (result.error) throw result.error;
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: state.key }); toast.success(t("Yuvarlama kuralı kaydedildi.")); },
    onError: () => toast.error(t("Yuvarlama kuralı kaydedilemedi.")),
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    const goal = String(values.get("goal") || ""), step = parseSavingsAmount(String(values.get("step") || ""));
    if (!eligible.some(g => g.id === goal) || step === null || step > 100000000) {
      toast.error(t("Geçerli hedef ve yuvarlama aralığı seçin.")); return;
    }
    save.mutate({ goal_id: goal, step_minor: step, enabled: values.has("enabled") });
  }
  if (!state.ready) return null;
  return <details className="rounded-xl border p-3">
    <summary className="cursor-pointer text-sm font-semibold">{t("Harcama yuvarlama kuralı")}</summary>
    {state.query.isError ? <p role="alert" className="text-sm text-destructive">{t("Yuvarlama bilgisi yüklenemedi.")}</p>
      : !eligible.length ? <p className="mt-2 text-sm text-muted-foreground">{t("Önce TL cinsinden bir kişisel hedef oluşturun.")}</p>
      : <form key={rule?.id || "new"} onSubmit={submit} className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">{t("Birikim hedefi")}<select name="goal" defaultValue={rule?.goal_id || ""} required className="h-10 rounded-md border bg-background px-2">
          <option value="" disabled>{t("Hedef seçin")}</option>{eligible.map(g => <option key={g.id} value={g.id}>{String(g.payload.name)}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm">{t("Yuvarlama aralığı (TL)")}<Input name="step" required inputMode="decimal" defaultValue={rule ? String(Number(rule.step_minor) / 100) : "10"} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={rule?.enabled ?? true} />{t("Etkin")}</label>
        <Button disabled={save.isPending || state.query.isLoading} type="submit">{t("Kuralı kaydet")}</Button>
      </form>}
    <p className="mt-2 text-xs text-muted-foreground">{t("Yeni giderlerin üst sınıra farkı hedefe kayıt olarak eklenir. Bankadan para aktarılmaz.")}</p>
  </details>;
}
