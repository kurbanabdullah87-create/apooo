import { useEffect, useState } from "react";
import { LockKeyhole, Fingerprint, Delete, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPinLockout, verifyPin, verifyPattern, verifyBiometric } from "@/lib/device-lock";
import { PatternGrid } from "@/components/app/PatternGrid";
import { APP_NAME } from "@/config/app";
import { supabase } from "@/integrations/supabase/client";
import { clearClientStorage } from "@/lib/security/appGuard";
import { clear as clearIdb } from "idb-keyval";
import { clearBankKeyCache } from "@/lib/bank";
export function DeviceLock({ user }: { user: string }) {
  const clearSession = async () => { clearClientStorage(); clearBankKeyCache(user); await Promise.allSettled([clearIdb()]); };
  const [locked, setLocked] = useState(() => {
    try {
      return Boolean(
        localStorage.getItem("saha-lock:" + user) ||
        localStorage.getItem("saha-pattern:" + user) ||
        localStorage.getItem("saha-biometric:" + user),
      );
    } catch {
      return false;
    }
  });
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [bio, setBio] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const [pattern, setPattern] = useState("");
  const [patternMode, setPatternMode] = useState(false);
  const [patternAvailable, setPatternAvailable] = useState(false);
  const [verified, setVerified] = useState(false);
  useEffect(() => {
    function enable() {
      setBio(Boolean(localStorage.getItem("saha-biometric:" + user)));
      setPatternAvailable(Boolean(localStorage.getItem("saha-pattern:" + user)));
      setPatternMode(Boolean(localStorage.getItem("saha-pattern:" + user)));
      setLocked(
        Boolean(
          localStorage.getItem("saha-lock:" + user) ||
          localStorage.getItem("saha-pattern:" + user) ||
          localStorage.getItem("saha-biometric:" + user),
        ),
      );
    }
    enable();
    const lock = () => enable();
    let hiddenAt = 0;
    function visibility() {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 60000) enable();
    }
    window.addEventListener("saha-lock", lock);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("saha-lock", lock);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [user]);
  useEffect(() => {
    const update = () => setRemaining(Math.ceil(getPinLockout(user).remainingMs / 1000));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [user]);
  if (!locked) return null;
  const unlock = () => { setVerified(true); window.setTimeout(() => { setLocked(false); setPin(""); setPattern(""); setError(""); setVerified(false); }, 500); };
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background p-6">
      <form
        className="w-full max-w-xs space-y-5 text-center"
        onSubmit={async (e) => {
          e.preventDefault();
          if (remaining > 0) {
            setError(`${remaining} saniye sonra tekrar deneyin.`);
            return;
          }
          if (patternMode ? await verifyPattern(user, pattern) : await verifyPin(user, pin)) {
            unlock();
          } else {
            const lockout = getPinLockout(user);
            setRemaining(Math.ceil(lockout.remainingMs / 1000));
            setError(lockout.remainingMs > 0 ? `${Math.ceil(lockout.remainingMs / 1000)} saniye kilitlendi.` : patternMode ? "Desen eşleşmedi" : "PIN hatalı");
          }
        }}
      >
        <div className={`pin-success-ring mx-auto grid size-16 place-items-center rounded-full border-2 transition-all duration-300 ${verified ? "is-verified scale-110 border-emerald-500 bg-emerald-500/15 text-emerald-500" : "border-primary/30 bg-primary/10 text-primary"}`}>{verified ? <Check className="size-7 animate-in zoom-in duration-300"/> : <LockKeyhole className="size-7"/>}</div>
        <h2 className="text-2xl font-bold">{APP_NAME} kilitli</h2>
        <p className="text-xs leading-5 text-muted-foreground">Bu kilit uygulama içi ek korumadır; cihazın ekran kilidinin yerine geçmez.</p>
        {patternMode ? <div className="space-y-3"><PatternGrid value={pattern} onChange={(next) => { setPattern(next); setError(""); }} disabled={remaining > 0 || verified} label="Kilidi açma deseni" tone={verified ? "success" : error ? "error" : "neutral"}/><Button type="button" variant="ghost" onClick={() => { setPattern(""); setError(""); }}>Deseni temizle</Button></div> : <div className="mx-auto w-full max-w-[18rem] space-y-4">
          <div role="group" aria-label="Girilen PIN haneleri" className={`pin-code-sequence relative grid grid-cols-4 gap-3 ${verified ? "is-verified" : ""}`}>
            {Array.from({ length: 4 }, (_, index) => <span key={index} aria-label={pin[index] ? "Hane girildi" : "Boş hane"} style={{ animationDelay: `${index * 70}ms` }} className={`pin-digit grid h-14 place-items-center rounded-xl border-2 text-2xl font-bold transition-colors ${error ? "border-destructive bg-destructive/10 text-destructive" : pin.length === 4 ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"}`}>{pin[index] ? "•" : ""}</span>)}
          </div>
          <div role="group" aria-label="Güvenli sayısal PIN tuş takımı" className="grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "delete"].map((key) => <Button key={key} type="button" variant="secondary" disabled={remaining > 0 || (key !== "delete" && key !== "clear" && pin.length >= 4)} aria-label={key === "delete" ? "Son haneyi sil" : key === "clear" ? "PIN'i temizle" : `PIN ${key}`} className="h-12 rounded-xl text-lg" onClick={() => { setError(""); setPin((value) => key === "delete" ? value.slice(0, -1) : key === "clear" ? "" : value.length < 4 ? value + key : value); }}>{key === "delete" ? <Delete className="size-4"/> : key === "clear" ? "C" : key}</Button>)}
          </div>
        </div>}
        <p className="text-destructive text-sm">{error}</p>
        <Button type="submit" className="w-full" disabled={remaining > 0 || verified || (patternMode ? pattern.length < 4 : pin.length !== 4)}>
          {remaining > 0 ? `Tekrar dene (${remaining} sn)` : verified ? "Doğrulandı" : "Kilidi aç"}
        </Button>
        {patternAvailable && <Button type="button" variant="ghost" className="w-full" onClick={() => { setPatternMode(!patternMode); setPattern(""); setPin(""); setError(""); }}>{patternMode ? "PIN ile devam et" : "Desen ile devam et"}</Button>}
        <Button type="button" variant="ghost" className="w-full text-xs" onClick={() => {
          if (!window.confirm("Uygulama kilidi ve biyometri bu cihazdan kaldırılacak; yerel oturum kapatılacak. Verilerin silinmez. Devam edilsin mi?")) return;
          try { localStorage.removeItem(`saha-lock:${user}`); localStorage.removeItem(`saha-pattern:${user}`); localStorage.removeItem(`saha-biometric:${user}`); } catch { /* sign-out still makes the server session unavailable here */ }
          void supabase.auth.signOut({ scope: "local" }).finally(async () => { await clearSession(); window.location.assign("/auth"); });
        }}>PIN veya deseni unuttum · güvenli çıkış yap</Button>
        {bio && (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={async () => {
              try {
                if (await verifyBiometric(user)) setLocked(false);
              } catch {
                setError("Cihaz doğrulaması tamamlanmadı");
              }
            }}
          >
            <Fingerprint />
            Parmak izi / FaceID
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={() => void supabase.auth.signOut({ scope: "local" }).finally(clearSession)}>
          Hesaptan çık
        </Button>
      </form>
    </div>
  );
}
