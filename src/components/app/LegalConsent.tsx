import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/config/app";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/lib/language";
import { LegalPreferencesProvider, type LegalPreferences } from "@/lib/legal-preferences";
import { getLegalStatus, recordLegalAcceptance, recordLegalPreference, type LegalStatus, type OptionalPurpose } from "@/lib/legal-consent";
import { LEGAL_VERSION } from "@/lib/legal-documents";
import { readRevocations, revocationPrefix, storeRevocation, RevocationPendingError } from "@/lib/legal-revocations";
import { clearSignupConsent, hasSignupConsent, rememberLegalAcceptance } from "@/lib/legal-intent";

export function LegalConsentFields({ privacy, terms, setPrivacy, setTerms }: {
  privacy: boolean; terms: boolean; setPrivacy: (value: boolean) => void; setTerms: (value: boolean) => void;
}) {
  const { t } = useLanguage();
  return <fieldset className="space-y-3 rounded-xl border border-border bg-muted/25 px-3.5 py-3 text-sm leading-relaxed">
    <legend className="px-1.5 text-xs font-semibold text-foreground">{t("Sözleşme ve aydınlatma")}</legend>
    <div className="flex items-start gap-3">
      <input id="legal-notice" type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)}/>
      <label htmlFor="legal-notice" className="min-w-0 text-muted-foreground"><Link to="/gizlilik" target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-2">{t("Gizlilik ve KVKK aydınlatma metni")}</Link> {t("hakkında bilgilendirildim.")}</label>
    </div>
    <div className="flex items-start gap-3 border-t border-border/70 pt-3">
      <input id="legal-terms" type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" checked={terms} onChange={(e) => setTerms(e.target.checked)}/>
      <label htmlFor="legal-terms" className="min-w-0 text-muted-foreground"><Link to="/kullanim-sartlari" target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-2">{t("Kullanıcı sözleşmesi ve kullanım şartlarını")}</Link> {t("okudum ve kabul ediyorum.")}</label>
    </div>
  </fieldset>;
}

export function LegalConsentGate({ user, children }: { user: User; children: ReactNode }) {
  const { t } = useLanguage();
  const cacheKey = `saha-legal-verified:${user.id}:${LEGAL_VERSION}`;
  const [status, setStatus] = useState<LegalStatus | null>(() => {
    try { return localStorage.getItem(cacheKey) === "true" ? { terms: true, privacy: true, analytics: false, gemini: false } : null; } catch { return null; }
  });
  const [error, setError] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  const pending = useRef<Set<OptionalPurpose> | null>(null);
  if (!pending.current) pending.current = readRevocations(user.id);
  const syncing = useRef<Promise<void> | null>(null);
  const verifiedAt = useRef(0);
  const refreshing = useRef(false);
  function apply(next: LegalStatus) {
    const masked = { ...next };
    for (const purpose of pending.current ?? []) masked[purpose] = false;
    setStatus(masked);
    try {
      if (next.terms && next.privacy) {
        localStorage.setItem(cacheKey, "true");
        rememberLegalAcceptance(user.email ?? "");
      }
      else localStorage.removeItem(cacheKey);
    } catch { /* Offline cache is optional. */ }
  }
  function syncRevocations(): Promise<void> {
    if (syncing.current) return syncing.current;
    if (!pending.current?.size) return Promise.resolve();
    if (!navigator.onLine) return Promise.reject(new RevocationPendingError());
    const task = (async () => {
      while (pending.current?.size) {
        const purpose = pending.current.values().next().value as OptionalPurpose;
        const next = await recordLegalPreference(purpose, false);
        pending.current.delete(purpose);
        storeRevocation(user.id, purpose, false);
        apply(next);
      }
    })();
    syncing.current = task;
    void task.finally(() => { if (syncing.current === task) syncing.current = null; }).catch(() => {});
    return task;
  }
  async function refresh() {
    if (refreshing.current || (verifiedAt.current && Date.now() - verifiedAt.current < 300_000 && !pending.current?.size)) return;
    refreshing.current = true;
    const request = ++sequence.current;
    setError(false);
    try {
      try { await syncRevocations(); } catch { /* Pending choices remain disabled locally. */ }
      let next = await getLegalStatus();
      const provider = typeof user.app_metadata?.provider === "string" ? user.app_metadata.provider : undefined;
      if ((!next.terms || !next.privacy) && hasSignupConsent(user.email ?? "", provider)) {
        next = await recordLegalAcceptance();
        if (next.terms && next.privacy) clearSignupConsent();
      }
      if ((!next.terms || !next.privacy) && user.email?.endsWith("@saha.local")) {
        const { data: roles, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
        if (roleError) throw roleError;
        if (roles?.some((row) => row.role === "cirak")) {
          const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
          if (signOutError) throw signOutError;
          window.location.replace("/auth?account=apprentice");
          return;
        }
      }
      if (next.terms && next.privacy && hasSignupConsent(user.email ?? "", provider)) clearSignupConsent();
      verifiedAt.current = Date.now();
      if (request === sequence.current) apply(next);
    } catch {
      if (request !== sequence.current) return;
      try {
        if (!navigator.onLine && localStorage.getItem(cacheKey) === "true") {
          setStatus({ terms: true, privacy: true, analytics: false, gemini: false }); return;
        }
      } catch { /* No verified offline cache. */ }
      setError(true);
    } finally { if (request === sequence.current) refreshing.current = false; }
  }
  useEffect(() => {
    void refresh();
    const onFocus = () => { if (navigator.onLine) void refresh(); };
    const onStorage = (event: StorageEvent) => {
      if (!event.key?.startsWith(revocationPrefix(user.id))) return;
      pending.current = readRevocations(user.id);
      setStatus((previous) => previous && {
        ...previous,
        analytics: previous.analytics && !pending.current?.has("analytics"),
        gemini: previous.gemini && !pending.current?.has("gemini"),
      });
      if (navigator.onLine) void refresh();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    window.addEventListener("storage", onStorage);
    const retry = window.setInterval(() => {
      if (navigator.onLine && pending.current?.size) void refresh();
    }, 30000);
    return () => {
      sequence.current++;
      refreshing.current = false;
      window.clearInterval(retry);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
      window.removeEventListener("storage", onStorage);
    };
    // The gate is keyed by user ID.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);
  async function save() {
    if (!privacy || !terms || busy) return;
    setBusy(true); setError(false); sequence.current++;
    try {
      const next = await recordLegalAcceptance();
      if (!next.terms || !next.privacy) throw new Error("consent_not_recorded");
      apply(next);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  async function setPreference(purpose: OptionalPurpose, enabled: boolean) {
    sequence.current++;
    if (!enabled) {
      pending.current?.add(purpose);
      storeRevocation(user.id, purpose, true);
      setStatus((previous) => previous && { ...previous, [purpose]: false });
      try { await syncRevocations(); }
      catch { throw new RevocationPendingError(); }
      return;
    }
    if (pending.current?.has(purpose)) throw new RevocationPendingError();
    const next = await recordLegalPreference(purpose, enabled);
    apply(next);
  }
  const preferences: LegalPreferences = { status: status ?? { terms: false, privacy: false, analytics: false, gemini: false }, userId: user.id, pendingRevocations: [...(pending.current ?? [])], setPreference };
  if (status?.terms && status.privacy) return <LegalPreferencesProvider value={preferences}>{children}</LegalPreferencesProvider>;
  // Existing accounts must not be interrupted by a registration screen on login.
  const createdAt = Date.parse(user.created_at);
  const newAccount = Number.isFinite(createdAt) && Date.now() - createdAt >= 0 && Date.now() - createdAt < 15 * 60_000;
  if (!newAccount) return <LegalPreferencesProvider value={preferences}>{children}</LegalPreferencesProvider>;
  if (!status && !error) return <div role="status" className="grid min-h-dvh place-items-center bg-background text-sm text-muted-foreground">{t("Onay bilgisi kontrol ediliyor…")}</div>;
  return <main className="grid min-h-dvh place-items-center bg-background px-4 py-8">
    <section className="w-full max-w-md space-y-5 rounded-3xl border bg-card p-5 shadow-xl sm:p-8">
      <div><p className="text-sm font-semibold text-primary">{APP_NAME}</p><h1 className="mt-1 text-2xl font-bold">{t("Devam etmek için sözleşmeyi onayla")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("Güncel sözleşmeyi ve aydınlatma metnini inceleyin.")} · {LEGAL_VERSION}</p></div>
      {status && <LegalConsentFields privacy={privacy} terms={terms} setPrivacy={setPrivacy} setTerms={setTerms}/>}
      {error && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{t("Onay bilgisi doğrulanamadı. Bağlantını kontrol edip tekrar dene.")}</p><Button variant="outline" onClick={() => void refresh()}>{t("Tekrar dene")}</Button></div>}
      {!status && !error && <p role="status" className="text-sm text-muted-foreground">{t("Onay bilgisi kontrol ediliyor…")}</p>}
      {status && <Button className="min-h-12 w-full" disabled={!privacy || !terms || busy} onClick={() => void save()}>{t("Kabul et ve devam et")}</Button>}
      <Button variant="ghost" className="min-h-12 w-full" disabled={busy} onClick={() => { void supabase.auth.signOut({ scope: "local" }).then(({error: e}) => { if (e) setError(true); }).catch(() => setError(true)); }}>{t("Kabul etmeden çıkış yap")}</Button>
    </section>
  </main>;
}
