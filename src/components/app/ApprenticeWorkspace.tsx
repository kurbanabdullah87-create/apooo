import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { payrollEntryAmount } from "@/lib/work";

const sections = [
  ["jobs", "İşler"], ["appointments", "Randevular"], ["payroll", "Yevmiyem"],
  ["customers", "Müşteriler"], ["transactions", "Cari hareketler"], ["expenses", "Giderler"],
] as const;
type Section = typeof sections[number][0];
const pageSchema = z.object({
  items: z.array(z.object({ id: z.string(), label: z.string().nullable(), date: z.string().nullable().optional(),
    status: z.string().nullable().optional(), currency: z.string().nullable().optional(),
    amount: z.union([z.string(), z.number()]).nullable().optional(),
    calculation: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).nullable().optional(), kind: z.string() })),
  has_more: z.boolean(),
});

export function ApprenticeWorkspace() {
  const me = useMe();
  const [section, setSection] = useState<Section>("jobs");
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ["apprentice-workspace", me.data?.id, section, offset],
    enabled: Boolean(me.data?.isApprentice), staleTime: 30_000, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("apprentice_workspace_page", { _section: section, _offset: offset });
      if (error) throw error;
      return pageSchema.parse(data);
    },
  });
  return <main className="space-y-4 p-4 sm:p-6">
    <header className="rounded-2xl border bg-card p-4"><p className="text-xs font-semibold text-primary">Çırak hesabı · Salt okunur</p>
      <h1 className="mt-1 text-2xl font-bold">Ustanın kayıtları</h1>
      <p className="mt-1 text-sm text-muted-foreground">Kayıtları ustanız yönetir. Buradan yalnızca görüntüleyebilirsiniz.</p></header>
    <nav aria-label="Kayıt bölümleri" className="flex flex-wrap gap-2">{sections.map(([id, label]) =>
      <Button key={id} type="button" variant={section === id ? "default" : "outline"} aria-pressed={section === id}
        onClick={() => { setSection(id); setOffset(0); }}>{label}</Button>)}</nav>
    {query.isLoading ? <p role="status">Kayıtlar yükleniyor…</p> : query.isError ? <div role="alert" className="rounded-xl border p-4">
      <p>Kayıtlar alınamadı. Bağlantınızı veya usta tarafından verilen erişimi kontrol edin.</p>
      <Button className="mt-2" variant="outline" onClick={() => void query.refetch()}>Yeniden dene</Button></div> :
      !query.data?.items.length ? <p className="rounded-xl border border-dashed p-5 text-muted-foreground">Bu bölümde kayıt yok.</p> :
      <ul className="divide-y rounded-2xl border bg-card">{query.data.items.map((item) => {
        const amount = item.amount != null ? Number(item.amount) : item.kind === "payroll" && item.calculation ? payrollEntryAmount(item.calculation) : NaN;
        return <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-4"><div className="min-w-0">
          <p className="break-words font-semibold">{item.label || "Kayıt"}</p><p className="text-sm text-muted-foreground">{[item.date?.slice(0, 10), item.status, item.kind === "debt" ? "Borç" : item.kind === "payment" ? "Ödeme" : ""].filter(Boolean).join(" · ")}</p></div>
          {Number.isFinite(amount) && <span className="font-semibold tabular-nums">{new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(amount)} {item.currency || ""}</span>}
        </li>;
      })}</ul>}
    <div className="flex items-center justify-between gap-2"><Button variant="outline" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 50))}>Önceki</Button>
      <span className="text-sm text-muted-foreground">Sayfa {offset / 50 + 1}</span>
      <Button variant="outline" disabled={!query.data?.has_more || query.isFetching} onClick={() => setOffset(offset + 50)}>Sonraki</Button></div>
  </main>;
}
