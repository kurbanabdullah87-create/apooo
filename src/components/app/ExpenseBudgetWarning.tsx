import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { useBusinessProfile } from "@/lib/work-profile-context";
import { useExpenses } from "@/lib/data";
import { formatTL } from "@/lib/finance";
import { useLanguage } from "@/lib/language";
import { categoryBudget, type BudgetEnvelope } from "@/lib/category-budget";

const db = supabase as unknown as SupabaseClient;
export function ExpenseBudgetWarning({ category, amount, date, open }: { category: string; amount: string; date: string; open: boolean }) {
  const { t } = useLanguage();
  const owner = useMe().data?.id;
  const { activeProfileId: profile } = useBusinessProfile();
  const expenses = useExpenses(open);
  const envelopes = useQuery({
    queryKey: ["budget-envelopes", owner, profile], enabled: open && !!owner && !!profile,
    queryFn: async () => {
      const { data, error } = await db.from("budget_envelopes").select("*").eq("owner_id", owner!).eq("profile_id", profile!);
      if (error) throw error;
      return data as BudgetEnvelope[];
    },
  });
  const envelope = envelopes.data?.find(row => row.category === category);
  if (!open || !envelope || expenses.isError || !expenses.data || !/^\d{4}-\d{2}/.test(date)) return null;
  const input = /^\d+(?:[,.]\d{1,2})?$/.test(amount.trim()) ? Math.round(Number(amount.replace(",", ".")) * 100) : 0;
  const status = categoryBudget(envelope, expenses.data, date.slice(0, 7), Number.isSafeInteger(input) ? input : 0);
  if (!status.over && (status.available <= 0 || status.projected < status.available * .8)) return null;
  return <p role="status" className={"rounded-xl border p-3 text-sm " + (status.over ? "border-destructive/40 text-destructive" : "border-warning/40 text-foreground")}>
    {status.over ? t("Bu gider aylık kategori limitini aşıyor.") : t("Kategori bütçesinin en az %80'i kullanılıyor.")}
    {" "}{t("Limit")} {formatTL(status.available / 100)} · {t("Bu giderle toplam")} {formatTL(status.projected / 100)}
  </p>;
}
