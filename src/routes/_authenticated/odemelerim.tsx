import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApprenticePayrollView } from "@/components/app/ApprenticePayrollView";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-me";
import { LanguageSelect } from "@/lib/language";
import { useApprenticeSection } from "@/lib/apprentice-navigation";

export const Route = createFileRoute("/_authenticated/odemelerim")({ component: PaymentsPage });

const recordsSchema = z.array(z.object({ id: z.string(), kind: z.enum(["job", "payroll", "advance", "payment"]), payload: z.record(z.string(), z.unknown()), created_at: z.string() }));
function PaymentsPage() {
  const me = useMe();
  const id = me.data?.id;
  const section = useApprenticeSection();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [passwordStatus, setPasswordStatus] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [section]);
  useEffect(() => {
    const search = () => {
      if (location.hash !== "#odemeler") location.hash = "odemeler";
      let attempts = 0;
      const focus = () => {
        const input = document.getElementById("personal-record-search");
        if (input) input.focus();
        else if (attempts++ < 20) window.setTimeout(focus, 100);
      };
      focus();
    };
    window.addEventListener("saha-personal-search", search);
    return () => window.removeEventListener("saha-personal-search", search);
  }, []);
  const leaves = useQuery({ queryKey: ["my-leave-history", id], enabled: Boolean(id && section === "izinler" && me.data?.isApprentice),
    staleTime: 30_000, queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase.from("staff_leave_requests").select("id,request_type,start_on,end_on,status")
        .eq("applicant_id", id).order("start_on", { ascending: false });
      if (error) throw error;
      return data;
    } });
  const records = useQuery({ queryKey: ["my-payments", id], enabled: Boolean(id && me.data?.isApprentice), staleTime: 0, refetchOnMount: "always", queryFn: async () => {
    if (!id) return [];
    const all: z.infer<typeof recordsSchema> = [];
    for (let offset = 0; ; offset += 500) {
      const result = await supabase.from("work_records").select("id,kind,payload,created_at")
        .in("kind", ["payroll", "advance", "payment"])
        .or(`worker_id.eq.${id},and(worker_id.is.null,owner_id.eq.${id})`)
        .order("created_at", { ascending: false }).order("id").range(offset, offset + 499);
      if (result.error) throw result.error;
      const batch = recordsSchema.parse(result.data ?? []);
      all.push(...batch);
      if (batch.length < 500) break;
    }
    return all;
  }});
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (password.length < 12 || password !== repeat) { setPasswordStatus("En az 12 karakter girin ve iki şifrenin aynı olduğundan emin olun."); return; }
    setSaving(true); setPasswordStatus("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword(""); setRepeat(""); setPasswordStatus("Şifre değiştirildi.");
    } catch { setPasswordStatus("Şifre değiştirilemedi. Bağlantınızı kontrol edip yeniden deneyin."); }
    finally { setSaving(false); }
  }
  return <div className="mx-auto max-w-4xl">
    {["panel", "takvim", "odemeler"].includes(section) && <ApprenticePayrollView key={section} section={section} records={records.data ?? []}
      name={me.data?.profile?.display_name || me.data?.profile?.username || "Çalışan"}
      loading={records.isLoading} failed={records.isError} retry={() => void records.refetch()}/>}
    {section === "izinler" && <section className="space-y-3 rounded-2xl border bg-card p-4">
      <h1 className="text-xl font-bold">İzin kayıtlarım</h1>
      <p className="text-sm text-muted-foreground">Yalnızca size ait izin talepleri ve durumları.</p>
      {leaves.isLoading ? <p role="status">Yükleniyor…</p> : leaves.isError ? <p role="alert">Kayıtlar alınamadı. <button className="underline" onClick={() => void leaves.refetch()}>Yeniden dene</button></p> :
        !leaves.data?.length ? <p className="text-sm text-muted-foreground">İzin kaydı bulunmuyor.</p> :
        leaves.data.map(r => <div key={r.id} className="rounded-xl border p-3"><p className="font-semibold">{r.request_type === "medical" ? "Rapor" : "İzin"}</p>
          <p className="text-sm text-muted-foreground">{r.start_on} – {r.end_on}</p><p className="mt-1 text-xs text-primary">{{ pending: "Bekliyor", approved: "Onaylandı", rejected: "Reddedildi", cancelled: "İptal" }[r.status] ?? r.status}</p></div>)}
    </section>}
    {(section === "ayarlar" || section === "sifre") && <div className="space-y-4 pb-4">
    <section id="ayarlar" className="scroll-mt-20 space-y-3 rounded-xl border bg-card p-4"><h2 className="font-semibold">Ayarlar</h2>
      <label className="block space-y-1 text-sm"><span>Uygulama dili</span><LanguageSelect/></label>
      <label className="block space-y-1 text-sm"><span>Görünüm</span><select defaultValue={typeof document === "undefined" ? "obsidian" : document.documentElement.dataset.appTheme ?? "obsidian"}
        className="min-h-12 w-full rounded-xl border bg-background px-3" onChange={e => {
          const theme = e.target.value; document.documentElement.dataset.appTheme = theme;
          document.documentElement.dataset.appMode = theme === "soft-light" ? "light" : "dark";
          try { localStorage.setItem("app_theme", theme); } catch { /* session preference */ }
        }}><option value="obsidian">Koyu</option><option value="emerald">Zümrüt</option><option value="soft-light">Açık</option></select></label>
    </section>
    <section id="sifre" className="scroll-mt-20 space-y-3 rounded-xl border bg-card p-4"><h2 className="font-semibold">Şifre değiştir</h2>
      <form onSubmit={(e) => void changePassword(e)} className="space-y-2"><Input type="password" autoComplete="new-password" aria-label="Yeni şifre" placeholder="Yeni şifre" minLength={12} value={password} onChange={(e) => setPassword(e.target.value)} required/><Input type="password" autoComplete="new-password" aria-label="Yeni şifre tekrar" placeholder="Yeni şifre tekrar" value={repeat} onChange={(e) => setRepeat(e.target.value)} required/><Button disabled={saving} type="submit">{saving ? "Değiştiriliyor…" : "Şifreyi değiştir"}</Button></form>
      {passwordStatus && <p role="status">{passwordStatus}</p>}
    </section>
    </div>}
  </div>;
}
