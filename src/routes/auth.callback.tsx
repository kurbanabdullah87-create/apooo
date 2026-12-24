import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Check, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/config/app";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { markUserActivity } from "@/lib/auth-activity";
import { defaultBrandMark, useAppBranding } from "@/lib/app-branding";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  head: () => ({ meta: [{ title: `Giriş tamamlanıyor — ${APP_NAME}` }] }),
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();
  const appBranding = useAppBranding();
  const appLogo = appBranding.data || defaultBrandMark;
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let errorRedirected = false;
    void (async () => {
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        const session = sessionData.session;
        if (window.location.search || window.location.hash) window.history.replaceState(window.history.state, document.title, window.location.pathname);
        if (sessionError || !session) throw new Error("OAuth oturumu bulunamadı");

        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) throw new Error("Giriş doğrulanamadı");
        markUserActivity(data.user.id);
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("display_name, username")
          .eq("id", data.user.id)
          .maybeSingle();
        if (profileError) throw profileError;

        const emailPrefix = (data.user.email ?? "").split("@")[0]?.toLocaleLowerCase("tr-TR");
        const currentName = profile?.display_name?.trim();
        const storedName = currentName && currentName.toLocaleLowerCase("tr-TR") !== emailPrefix && currentName !== profile?.username;
        if (storedName) {
          await navigate({ to: "/panel", replace: true });
          return;
        }
        if (active) {
          setUserId(data.user.id);
          setChecking(false);
        }
      } catch {
        if (active) {
          toast.error("Giriş tamamlanamadı. Yeniden deneyebilirsin.");
          if (!errorRedirected) {
            errorRedirected = true;
            await navigate({ to: "/auth", replace: true });
          } else setChecking(false);
        }
      }
    })();
    return () => { active = false; };
  }, [navigate]);

  async function completeProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || firstName.trim().length < 2 || lastName.trim().length < 2) {
      toast.error("Ad ve soyad alanlarını doldur.");
      return;
    }
    setSaving(true);
    const fullName = `${firstName.trim()} ${lastName.trim()}`;
    const { data, error } = await supabase.from("profiles").update({ display_name: fullName }).eq("id", userId).select("id").maybeSingle();
    if (error || !data) {
      toast.error("Ad soyad kaydedilemedi. Oturumu kapatıp tekrar deneyin.");
      setSaving(false);
      return;
    }
    toast.success("Hesabın hazır.");
    await navigate({ to: "/panel", replace: true });
  }

  if (checking) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background p-6 text-foreground">
        <div role="status" className="flex items-center gap-3 text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-5 shrink-0 motion-safe:animate-spin" />
          Giriş güvenli şekilde doğrulanıyor…
        </div>
      </main>
    );
  }

  return <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8"><section className="w-full max-w-md rounded-3xl border bg-card p-6 shadow-xl sm:p-8">
    <div className="mb-7 flex items-center gap-3"><img src={appLogo} alt={`${APP_NAME} logosu`} className="size-12 rounded-2xl object-cover" onError={(event) => { event.currentTarget.src = defaultBrandMark; }}/><div><h1 className="text-xl font-bold">{APP_NAME} hesabını tamamla</h1><p className="text-sm text-muted-foreground">Bir kez adını ve soyadını ekle.</p></div></div>
    <p className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-muted-foreground"><ShieldCheck className="size-4 shrink-0 text-emerald-600"/>Giriş sağlayıcısı doğrulandı. Bu bilgiler profilinde gösterilir.</p>
    <form className="space-y-4" onSubmit={(event) => void completeProfile(event)}>
      <div className="space-y-2"><Label htmlFor="oauth-first-name">Ad</Label><Input id="oauth-first-name" autoComplete="given-name" maxLength={80} required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="h-11 rounded-xl"/></div>
      <div className="space-y-2"><Label htmlFor="oauth-last-name">Soyad</Label><Input id="oauth-last-name" autoComplete="family-name" maxLength={80} required value={lastName} onChange={(e) => setLastName(e.target.value)} className="h-11 rounded-xl"/></div>
      <Button className="h-11 w-full rounded-xl" disabled={saving}>{saving ? <Loader2 className="animate-spin"/> : <><Check/>Kaydet ve devam et</>}</Button>
    </form>
  </section></main>;
}
