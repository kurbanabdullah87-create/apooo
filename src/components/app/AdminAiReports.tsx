import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Report = { id: string; scope: string; reason: string; note: string; answer_excerpt: string; created_at: string; reviewed_at: string | null };

export function AdminAiReports() {
  const cache = useQueryClient();
  const reports = useQuery({
    queryKey: ["admin-ai-reports"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_ai_reports" as never);
      if (error) throw error;
      return data as unknown as Report[];
    },
  });
  const review = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("admin_review_ai_report" as never, { _id: id } as never);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Bildirim incelendi olarak işaretlendi."); void cache.invalidateQueries({ queryKey: ["admin-ai-reports"] }); },
    onError: () => toast.error("Bildirim güncellenemedi."),
  });
  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <h2 className="font-semibold">Yapay zekâ bildirimleri</h2>
    {reports.isLoading && <p role="status">Bildirimler yükleniyor…</p>}
    {reports.isError && <Button variant="outline" onClick={() => void reports.refetch()}>Yeniden dene</Button>}
    {reports.data?.length === 0 && <p className="text-sm text-muted-foreground">Bildirim yok.</p>}
    {reports.data?.map((report) => <article key={report.id} className="space-y-2 rounded-xl border p-3 text-sm">
      <p className="font-semibold">{report.reason} · {report.scope}</p>
      <p className="whitespace-pre-wrap break-words">{report.answer_excerpt}</p>
      {report.note && <p className="break-words text-muted-foreground">{report.note}</p>}
      {report.reviewed_at ? <p className="text-muted-foreground">İncelendi</p> :
        <Button size="sm" disabled={review.isPending} onClick={() => review.mutate(report.id)}>İncelendi olarak işaretle</Button>}
    </article>)}
  </section>;
}

