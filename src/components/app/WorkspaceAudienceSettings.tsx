import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { usePlatformNavigation, useSavePlatformNavigation } from "@/lib/platform-navigation";
import { audienceOverrides, workspaceFeatures, type Audience } from "@/lib/workspace-audiences";
import type { WorkspaceType } from "@/lib/workspace-type";

export function WorkspaceAudienceSettings() {
  const navigation = usePlatformNavigation();
  const save = useSavePlatformNavigation();
  const [draft, setDraft] = useState<Record<string, Audience> | null>(null);
  const [busy, setBusy] = useState(false);
  const values = draft ?? audienceOverrides(navigation.data?.workspace_audiences);
  async function persist() {
    setBusy(true);
    try { await save({ workspace_audiences: values }); setDraft(null); toast.success("Hesap türü menüleri kaydedildi."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Kaydedilemedi."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <h2 className="font-semibold">Hesap türlerine göre özellikler</h2>
    <p className="text-sm text-muted-foreground">Usta ve İşveren menülerini yönetin. Ortak özellikler iki hesapta da görünür. Bu ayar veri erişim yetkisi vermez.</p>
    {navigation.isError && <p role="alert">Menü ayarları yüklenemedi. <button className="underline" onClick={() => void navigation.refetch()}>Yeniden dene</button></p>}
    {Object.entries(workspaceFeatures).map(([path, feature]) => <label key={path} className="flex min-h-12 items-center justify-between gap-3 border-b py-2 text-sm">
      <span>{feature.label}</span><select className="min-h-10 rounded-lg border bg-background px-2" value={values[path] ?? feature.audience}
        onChange={e => setDraft({ ...values, [path]: e.target.value as Audience })}>
        <option value="usta">Usta</option><option value="isveren">İşveren</option><option value="ortak">Ortak</option>
      </select>
    </label>)}
    <div className="flex flex-wrap gap-2"><Button disabled={!draft || busy || !navigation.data} onClick={() => void persist()}>Kaydet</Button>
      <Button variant="outline" disabled={busy || !navigation.data} onClick={() => setDraft({})}>Varsayılanları seç</Button></div>
  </section>;
}

export function WorkspaceAccountAdmin() {
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Record<string, WorkspaceType>>({});
  const accounts = useQuery({ queryKey: ["admin-workspace-types"], staleTime: 60_000, queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_list_workspace_types");
    if (error) throw error;
    return data ?? [];
  } });
  const change = useMutation({ mutationFn: async ({ id, type }: { id: string; type: WorkspaceType }) => {
    const { error } = await supabase.rpc("admin_set_workspace_type", { _user_id: id, _type: type });
    if (error) throw new Error("Hesap türü değiştirilemedi.");
  }, onSuccess: (_, { id }) => {
    setDraft(current => { const next = { ...current }; delete next[id]; return next; });
    void client.invalidateQueries({ queryKey: ["admin-workspace-types"] });
    void client.invalidateQueries({ queryKey: ["workspace-type", id] });
    toast.success("Hesap türü güncellendi.");
  }, onError: error => toast.error(error.message) });
  const rows = (accounts.data ?? []).filter(a => `${a.display_name ?? ""} ${a.email}`.toLocaleLowerCase("tr-TR").includes(search.toLocaleLowerCase("tr-TR").trim()));
  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <h2 className="font-semibold">Hesap türü yönetimi</h2>
    <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Ad veya e-posta ara" aria-label="Hesap ara"/>
    {accounts.isLoading ? <p role="status">Hesaplar yükleniyor…</p> : accounts.isError ? <p role="alert">Liste alınamadı. <button className="underline" onClick={() => void accounts.refetch()}>Yeniden dene</button></p> :
      !rows.length ? <p className="text-sm text-muted-foreground">Hesap bulunamadı.</p> :
      rows.map(a => <div key={a.user_id} className="flex flex-wrap items-center gap-2 rounded-xl border p-3">
        <div className="min-w-0 flex-1"><p className="truncate font-medium">{a.display_name || a.email}</p><p className="truncate text-xs text-muted-foreground">{a.email}</p></div>
        <select aria-label={`${a.email} hesap türü`} className="min-h-10 rounded-lg border bg-background px-2" value={draft[a.user_id] ?? a.workspace_type}
          onChange={e => setDraft(d => ({ ...d, [a.user_id]: e.target.value as WorkspaceType }))}>
          <option value="usta">Usta</option><option value="isveren">İşveren</option>
        </select>
        <Button size="sm" disabled={!draft[a.user_id] || draft[a.user_id] === a.workspace_type || change.isPending}
          onClick={() => { const type = draft[a.user_id]; if (type) change.mutate({ id: a.user_id, type }); }}>Kaydet</Button>
      </div>)}
  </section>;
}
