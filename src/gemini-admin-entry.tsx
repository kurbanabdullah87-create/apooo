import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GeminiAdminStatus } from "@/components/app/GeminiAdminStatus";
import { supabase } from "@/integrations/supabase/client";
import "./styles.css";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function GeminiManagement() {
  const [state, setState] = useState<"checking" | "admin" | "login" | "denied" | "error">("checking");
  const [attempt, setAttempt] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  async function switchAccount() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(false);
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      window.location.assign("/auth");
    } catch { setSignOutError(true); setSigningOut(false); }
  }
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) { if (active) setState("login"); return; }
        const { data, error } = await supabase.rpc("is_admin");
        if (active) setState(error ? "error" : data === true ? "admin" : "denied");
      } catch { if (active) setState("error"); }
    })();
    return () => { active = false; };
  }, [attempt]);
  return <main className="mx-auto max-w-xl space-y-4 p-4 sm:p-8">
    <a href="/ayarlar" className="text-sm text-primary underline">← Ayarlara dön</a>
    <h1 className="text-2xl font-semibold">Yapay zekâ yönetimi</h1>
    {state === "checking" && <p role="status">Yetki doğrulanıyor…</p>}
    {state === "login" && <p>Yönetici hesabınızla giriş yapın. <a href="/auth" className="text-primary underline">Girişe git</a></p>}
    {state === "denied" && <div className="space-y-3"><p role="alert">Bu sayfa için yönetici yetkisi gerekiyor.</p>
      <button type="button" className="rounded-lg border px-4 py-2" disabled={signingOut} onClick={() => void switchAccount()}>{signingOut ? "Çıkış yapılıyor…" : "Başka hesapla giriş yap"}</button>
      {signOutError && <p role="alert">Çıkış yapılamadı. Yeniden deneyin.</p>}
    </div>}
    {state === "error" && <div role="alert">Yetki doğrulanamadı. <button className="text-primary underline" onClick={() => { setState("checking"); setAttempt((n) => n + 1); }}>Yeniden dene</button></div>}
    {state === "admin" && <GeminiAdminStatus/>}
  </main>;
}

createRoot(document.getElementById("root")!).render(<QueryClientProvider client={queryClient}><GeminiManagement/></QueryClientProvider>);
