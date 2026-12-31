import { useWorkspaceType } from "@/lib/workspace-type";

export function WorkspaceTypeSettings({ ownerId }: { ownerId: string }) {
  const current = useWorkspaceType(ownerId);
  return <section className="space-y-3 rounded-2xl border bg-card p-4">
    <h2 className="font-semibold">Hesap ve çalışma düzeni</h2>
    <p className="font-semibold text-primary">{current.isLoading ? "Yükleniyor…" : current.data === "isveren" ? "İşveren hesabı" : "Usta hesabı"}</p>
    <p className="text-sm text-muted-foreground">Hesap türünüz ve ortak araçlar menüde görünür. Değişiklik için yöneticinize başvurun.</p>
    {current.isError && <p role="alert" className="text-sm">Tercih yüklenemedi. <button className="underline" onClick={() => void current.refetch()}>Yeniden dene</button></p>}
  </section>;
}
