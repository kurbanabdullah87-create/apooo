import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, ShieldCheck, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { listApprentices, setApprenticeAccess, updateApprentice, type Apprentice } from "@/lib/team.functions";
import { normalizeUsername } from "@/lib/username";
import { StaffEmploymentPanel } from "@/components/app/StaffEmploymentPanel";
import { useStaffSettings } from "@/lib/staff-settings";
import { todayISO } from "@/lib/finance";

export function ApprenticeManager({ ownerId }: { ownerId: string }) {
  const client = useQueryClient();
  const key = ["apprentices", ownerId];
  const members = useQuery({ queryKey: key, queryFn: listApprentices, staleTime: 60_000 });
  const settings = useStaffSettings(ownerId);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "paused">("all");
  const shown = (members.data ?? []).filter(member =>
    (filter === "all" || (filter === "active" ? member.enabled : !member.enabled)) &&
    `${member.name} ${member.username} ${settings.data?.find(s => s.worker_id === member.id)?.title ?? ""}`.toLocaleLowerCase("tr-TR").includes(search.trim().toLocaleLowerCase("tr-TR")));
  const [editing, setEditing] = useState<Apprentice | null>(null);
  const [staff, setStaff] = useState<Apprentice | null>(null);
  const [password, setPassword] = useState("");
  const access = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => setApprenticeAccess(id, enabled),
    onSuccess: () => { void client.invalidateQueries({ queryKey: key }); toast.success("Çırak erişimi güncellendi."); },
    onError: (error) => toast.error(error.message),
  });
  const update = useMutation({
    mutationFn: async () => {
      if (!editing) throw new Error("Hesap seçilmedi.");
      await updateApprentice(editing, password || undefined);
    },
    onSuccess: () => {
      setEditing(null); setPassword("");
      void client.invalidateQueries({ queryKey: key });
      toast.success("Çırak hesabı güncellendi.");
    },
    onError: (error) => toast.error(error.message),
  });
  const close = () => { setEditing(null); setPassword(""); };
  return <div className="space-y-3 border-t pt-4">
    <h3 className="flex items-center gap-2 font-semibold"><UsersRound className="size-5 text-primary"/>Çırak yönetimi</h3>
    <p className="text-sm text-muted-foreground">Çıraklar yalnız kendi yevmiye kayıtlarına erişebilir. Hesap bilgilerini ve erişim durumunu buradan yönetin.</p>
    {!!members.data?.length && <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{members.data.filter(m => m.enabled).length} etkin · {members.data.filter(m => !m.enabled).length} duraklatıldı</p>
      <Input aria-label="Çalışan ara" placeholder="Ad veya görev ara" value={search} onChange={e => setSearch(e.target.value)}/>
      <div className="flex flex-wrap gap-2">{([["all", "Tümü"], ["active", "Etkin"], ["paused", "Duraklatıldı"]] as const).map(([v, label]) =>
        <Button key={v} type="button" size="sm" variant={filter === v ? "default" : "outline"} onClick={() => setFilter(v)}>{label}</Button>)}</div>
    </div>}
    {members.isLoading ? <p className="text-sm text-muted-foreground">Hesaplar yükleniyor…</p> :
      members.isError ? <div className="text-sm text-destructive">Liste alınamadı. <button className="underline" onClick={() => void members.refetch()}>Yeniden dene</button></div> :
      !members.data?.length ? <p className="text-sm text-muted-foreground">Henüz çırak hesabı yok. Yukarıdaki formdan oluşturabilirsiniz.</p> :
      !shown.length ? <p className="text-sm text-muted-foreground">Filtreye uyan çalışan yok.</p> :
      shown.map((member) => <div key={member.id} className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex items-start gap-3"><div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 font-semibold text-primary">{(member.name || member.username).slice(0, 1).toLocaleUpperCase("tr-TR")}</div>
          <div className="min-w-0 flex-1"><p className="truncate font-semibold">{member.name || member.username}</p><p className="truncate text-xs text-muted-foreground">@{member.username}</p></div>
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${member.enabled ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"}`}>{member.enabled ? "Etkin" : "Duraklatıldı"}</span>
        </div>
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4"/>Yalnız kendi yevmiyesi</p>
        {(() => { const s = settings.data?.find(v => v.worker_id === member.id); return s && <div className="space-y-1 rounded-xl bg-muted/40 p-3 text-sm">
          {s.title && <p>{s.title}</p>}
          {s.pay_rate != null && <p>{new Intl.NumberFormat("tr-TR", { style: "currency", currency: s.currency }).format(s.pay_rate)} / {s.pay_type === "hourly" ? "saat" : "gün"}</p>}
          {s.payroll_day && <p className="text-xs text-muted-foreground">Ödeme günü · Ayın {s.payroll_day}. günü</p>}
          {s.sgk_reminder && <p className={s.sgk_reminder <= todayISO() ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground"}>SGK kontrolü · {s.sgk_reminder.split("-").reverse().join(".")}</p>}
        </div>; })()}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setStaff(member)}>Çalışan dosyası</Button>
          <Button variant="outline" size="sm" onClick={() => { setEditing(member); setPassword(""); }}><Pencil className="mr-1 size-4"/>Düzenle</Button>
          <Button variant="secondary" size="sm" disabled={access.isPending} onClick={() => access.mutate({ id: member.id, enabled: !member.enabled })}>{member.enabled ? "Yevmiye erişimini duraklat" : "Yevmiye erişimini aç"}</Button>
        </div>
      </div>)}
    <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Çırak hesabını düzenle</DialogTitle></DialogHeader>
        {editing && <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); update.mutate(); }}>
          <div className="space-y-2"><Label htmlFor="edit-member-name">Ad soyad</Label><Input id="edit-member-name" required minLength={2} maxLength={100} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })}/></div>
          <div className="space-y-2"><Label htmlFor="edit-member-login">Kullanıcı adı</Label><Input id="edit-member-login" required minLength={3} maxLength={24} autoCapitalize="none" value={editing.username} onChange={(e) => setEditing({ ...editing, username: normalizeUsername(e.target.value) })}/></div>
          <div className="space-y-2"><Label htmlFor="edit-member-password">Yeni şifre (isteğe bağlı)</Label><Input id="edit-member-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)}/><p className="text-xs text-muted-foreground">Boş bırakırsanız şifre değişmez.</p></div>
          <Button type="submit" className="w-full" disabled={update.isPending}>{update.isPending ? "Kaydediliyor…" : "Değişiklikleri kaydet"}</Button>
        </form>}
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(staff)} onOpenChange={open => { if (!open) setStaff(null); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto overscroll-contain">
        <DialogHeader><DialogTitle>Çalışan yönetimi</DialogTitle></DialogHeader>
        {staff && <StaffEmploymentPanel key={staff.id} member={staff}/>}
      </DialogContent>
    </Dialog>
  </div>;
}
