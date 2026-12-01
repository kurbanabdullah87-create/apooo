import { useEffect, useState } from "react";
import { LockKeyhole, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getPinLockout, verifyPin, verifyBiometric } from "@/lib/device-lock";
import { APP_NAME } from "@/config/app";
import { supabase } from "@/integrations/supabase/client";
import { clearClientStorage } from "@/lib/security/appGuard";
export function DeviceLock({ user }: { user: string }) {
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [bio, setBio] = useState(false);
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    function enable() {
      setBio(Boolean(localStorage.getItem("saha-biometric:" + user)));
      setLocked(
        Boolean(
          localStorage.getItem("saha-lock:" + user) ||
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
          if (await verifyPin(user, pin)) {
            setLocked(false);
            setPin("");
            setError("");
          } else {
            const lockout = getPinLockout(user);
            setRemaining(Math.ceil(lockout.remainingMs / 1000));
            setError(lockout.remainingMs > 0 ? `${Math.ceil(lockout.remainingMs / 1000)} saniye kilitlendi.` : "PIN hatalı");
          }
        }}
      >
        <LockKeyhole className="mx-auto size-10 text-primary" />
        <h2 className="text-2xl font-bold">{APP_NAME} kilitli</h2>
        <Input
          aria-label="Kilit PIN kodu"
          type="password"
          inputMode="numeric"
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          autoFocus
        />
        <p className="text-destructive text-sm">{error}</p>
        <Button type="submit" className="w-full" disabled={remaining > 0}>
          {remaining > 0 ? `Tekrar dene (${remaining} sn)` : "Kilidi aç"}
        </Button>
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
        <Button type="button" variant="ghost" onClick={() => void supabase.auth.signOut({ scope: "local" }).finally(clearClientStorage)}>
          Hesaptan çık
        </Button>
      </form>
    </div>
  );
}
