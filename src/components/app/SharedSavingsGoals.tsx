import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Link2, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoalCard, savingsUnits } from "@/components/app/SavingsGoals";
import { parseSavingsAmount, savingsToday, type SavingsMovement } from "@/lib/savings-goals";
import { useLanguage } from "@/lib/language";

const db = supabase as unknown as SupabaseClient;
type Goal = { id: string; owner_id: string; name: string; target_minor: number; target_date: string; currency: string };
type Movement = { goal_id: string; amount_minor: number; direction: "deposit" | "withdraw"; created_at: string };

export function SharedSavingsGoals() {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const [userId, setUserId] = useState("");
  const [invite, setInvite] = useState<{ goal: string; url: string } | null>(null);
  const [joinToken, setJoinToken] = useState("");
  useEffect(() => {
    setJoinToken(new URLSearchParams(window.location.hash.slice(1)).get("savings-invite") || "");
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id || ""));
    void supabase.auth.getSession().then(({ data: session }) => setUserId(session.session?.user.id || ""));
    return () => data.subscription.unsubscribe();
  }, []);
  const key = ["shared-savings", userId];
  const query = useQuery({
    queryKey: key, enabled: !!userId,
    queryFn: async () => {
      const [goals, movements] = await Promise.all([
        db.from("shared_savings_goals").select("*").order("created_at", { ascending: false }),
        db.from("shared_savings_movements").select("goal_id,amount_minor,direction,created_at").order("created_at"),
      ]);
      if (goals.error) throw goals.error;
      if (movements.error) throw movements.error;
      return { goals: goals.data as Goal[], movements: movements.data as Movement[] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const action = useMutation({
    mutationFn: async ({ fn, args }: { fn: string; args: Record<string, string | number> }) => {
      const { data, error } = await db.rpc(fn, args);
      if (error) throw error;
      return data as unknown;
    },
    onSuccess: refresh,
    onError: () => toast.error(t("Ortak hedef işlemi yapılamadı. Bağlantıyı ve erişiminizi kontrol edin.")),
  });
  const create = useMutation({
    mutationFn: async (goal: { name: string; target_minor: number; target_date: string; currency: string }) => {
      const { error } = await db.from("shared_savings_goals").insert(goal);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error(t("Ortak hedef kaydedilemedi.")),
  });
  async function addGoal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form);
    const name = String(data.get("name") || "").trim(), target = parseSavingsAmount(String(data.get("target") || ""));
    const due = String(data.get("due") || ""), currency = String(data.get("currency") || "TRY");
    if (!name || target === null || !due || due < savingsToday() || !savingsUnits.includes(currency as typeof savingsUnits[number])) {
      toast.error(t("Hedef adı, geçerli tutar ve gelecek tarih girin.")); return;
    }
    try { await create.mutateAsync({ name, target_minor: target, target_date: due, currency }); form.reset(); } catch { /* Bildirim mutation tarafından gösterilir. */ }
  }
  async function makeInvite(goal: string) {
    try {
      const token = await action.mutateAsync({ fn: "create_savings_invite", args: { g: goal } });
      if (typeof token === "string") setInvite({ goal, url: window.location.origin + "/saglik#savings-invite=" + token });
    } catch { /* Bildirim mutation tarafından gösterilir. */ }
  }
  async function join() {
    try {
      await action.mutateAsync({ fn: "accept_savings_invite", args: { token: joinToken } });
      setJoinToken("");
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      toast.success(t("Ortak hedefe katıldınız."));
    } catch { /* Bildirim mutation tarafından gösterilir. */ }
  }
  const movements: SavingsMovement[] = (query.data?.movements || []).map(m => ({
    goalId: m.goal_id, amountMinor: Number(m.amount_minor), direction: m.direction, createdAt: m.created_at,
  }));
  return <section className="space-y-4 rounded-3xl border bg-card/50 p-4 sm:p-6">
    <header className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" /><h2 className="text-lg font-semibold">{t("Ortak birikim hedefleri")}</h2></header>
    {joinToken && <div className="space-y-2 rounded-xl border p-3">
      <p className="text-sm">{t("Davet edilen ortak hedefe katılmak ister misiniz?")}</p>
      <Button type="button" disabled={action.isPending || !userId} onClick={() => void join()}>{t("Hedefe katıl")}</Button>
    </div>}
    <details>
      <summary className="cursor-pointer text-sm font-medium text-primary">{t("Ortak hedef oluştur")}</summary>
      <form onSubmit={addGoal} className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">{t("Hedef adı")}<Input name="name" required maxLength={120} /></label>
        <label className="grid gap-1 text-sm">{t("Hedef tutarı")}<Input name="target" inputMode="decimal" required /></label>
        <label className="grid gap-1 text-sm">{t("Hedef tarihi")}<Input name="due" type="date" min={savingsToday()} required /></label>
        <label className="grid gap-1 text-sm">{t("Para birimi")}<select name="currency" className="h-10 rounded-md border bg-background px-3">{savingsUnits.map(c => <option key={c} value={c}>{c === "XAU_GRAM" ? t("Gram altın") : c}</option>)}</select></label>
        <Button type="submit" disabled={create.isPending}>{t("Hedefi kaydet")}</Button>
      </form>
    </details>
    {query.isLoading && userId ? <p>{t("Yükleniyor")}</p> : query.isError ? <p role="alert" className="text-destructive">{t("Ortak hedefler yüklenemedi. Tekrar deneyin.")}</p>
      : !query.data?.goals.length ? <p className="text-sm text-muted-foreground">{t("Bir ortak hedef oluşturun veya davet bağlantısını açın.")}</p>
      : <div className="grid gap-3 md:grid-cols-2">{query.data.goals.map(g =>
        <GoalCard key={g.id} goal={{ id: g.id, payload: { name: g.name, target_minor: Number(g.target_minor), target_date: g.target_date, currency: g.currency } }} movements={movements}
          onMovement={async (amount, direction) => { await action.mutateAsync({ fn: "add_shared_savings_movement", args: { g: g.id, amount, direction_arg: direction } }); toast.success(t("Kaydedildi.")); }}>
          {g.owner_id === userId && <div className="space-y-2">
            <Button type="button" variant="outline" disabled={action.isPending} onClick={() => void makeInvite(g.id)}><Link2 className="mr-2 h-4 w-4" />{t("Davet bağlantısı oluştur")}</Button>
            {invite?.goal === g.id && <div className="space-y-1"><p className="text-xs text-muted-foreground">{t("Bağlantıyı yalnız güvendiğiniz kişiyle paylaşın. 7 gün geçerlidir ve bir kez kullanılır.")}</p>
              <Input readOnly value={invite.url} aria-label={t("Davet bağlantısı")} onFocus={e => e.currentTarget.select()} />
              <Button type="button" variant="outline" onClick={() => { void navigator.clipboard?.writeText(invite.url).then(() => toast.success(t("Bağlantı kopyalandı."))).catch(() => toast.info(t("Bağlantıyı seçip kopyalayın."))); }}>{t("Kopyala")}</Button>
            </div>}
            <Button type="button" variant="ghost" disabled={action.isPending} onClick={() => {
              if (window.confirm(t("Tüm ortakların erişimi ve davet bağlantıları kaldırılsın mı?"))
              ) void action.mutateAsync({ fn: "stop_savings_sharing", args: { g: g.id } }).then(() => { setInvite(null); toast.success(t("Paylaşım durduruldu.")); }).catch(() => {});
            }}>{t("Paylaşımı durdur")}</Button>
          </div>}
        </GoalCard>)}</div>}
  </section>;
}
