import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, Loader2, LockKeyhole, Mail, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { TurnstileCaptcha } from "@/components/app/TurnstileCaptcha";
import { Button } from "@/components/ui/button";
import { APP_NAME, PRIVACY_NOTICE_VERSION, TERMS_VERSION } from "@/config/app";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InstallButton } from "@/components/app/InstallButton";
import { supabase } from "@/integrations/supabase/client";
import { safeJsonParse } from "@/lib/security/appGuard";
import { LanguageSelect, useLanguage } from "@/lib/language";
import { getRememberMe, setRememberMe } from "@/integrations/supabase/rememberedAuthStorage";
import { normalizeUsername, USERNAME_RE, usernameToEmail } from "@/lib/username";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { authRedirectTo } from "@/lib/auth-redirect";
import { clearAuthBounce, consumeAuthBounceStop, isAuthBounceStopped, recordAuthBounce } from "@/lib/auth-bounce";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: `Giriş — ${APP_NAME}` },
      { name: "description", content: `${APP_NAME} hesabınıza güvenli şekilde giriş yapın.` },
      { name: "robots", content: "noindex,nofollow" },
      { property: "og:title", content: `Giriş — ${APP_NAME}` },
      { property: "og:description", content: `${APP_NAME} hesabınıza güvenli şekilde giriş yapın.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async () => {
    if (isAuthBounceStopped()) return;
    const user = await getAuthenticatedUserWithin();
    if (user) {
      if (!recordAuthBounce()) return;
      throw redirect({ to: "/panel" });
    }
  },
  component: AuthPage,
});

function AuthBrandMark() {
  return <span className="auth-brand-mark" aria-hidden="true">
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 12.5c5.6-2.5 11-1.5 16 2.2v22c-5-3.7-10.4-4.7-16-2.2v-22Z" fill="url(#brand-left)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="M40 12.5c-5.6-2.5-11-1.5-16 2.2v22c5-3.7 10.4-4.7 16-2.2v-22Z" fill="url(#brand-right)" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
      <path d="m28.5 25 3 3 6-7" stroke="#9FFFE0" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M11.5 18.5c2.4-.6 4.7-.4 7 .7M11.5 23c2.4-.6 4.7-.4 7 .7M11.5 27.5c2.4-.6 4.7-.4 7 .7" stroke="#B7F7E4" strokeOpacity=".7" strokeWidth="1.4" strokeLinecap="round"/>
      <circle cx="35.5" cy="13" r="5.5" fill="#D8B66F" stroke="#17170F" strokeWidth="1.5"/>
      <path d="M35.5 10.5v5M37 11.4c-.4-.6-2.8-.8-3 0-.3 1.2 3.5.8 3 2.5-.3 1-2.5 1.2-3.3.2" stroke="#272015" strokeWidth=".85" strokeLinecap="round"/>
      <defs><linearGradient id="brand-left" x1="8" y1="12" x2="25" y2="38" gradientUnits="userSpaceOnUse"><stop stopColor="#1A4437"/><stop offset="1" stopColor="#10251F"/></linearGradient><linearGradient id="brand-right" x1="40" y1="12" x2="24" y2="39" gradientUnits="userSpaceOnUse"><stop stopColor="#37C7A0"/><stop offset="1" stopColor="#126F59"/></linearGradient></defs>
    </svg>
  </span>;
}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5"><path fill="#FFC107" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z"/><path fill="#FF3D00" d="M24 44c5.5 0 10.2-1.8 13.6-4.9l-6.7-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.7v5.2A20 20 0 0 0 24 44Z"/><path fill="#4CAF50" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.2H5.7a20 20 0 0 0 0 17.6l6.9-5.2Z"/><path fill="#1976D2" d="M24 12c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 6 29.5 4 24 4A20 20 0 0 0 5.7 15.2l6.9 5.2C14.2 15.6 18.7 12 24 12Z"/></svg>;
}

function AppleMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-current"><path d="M16.37 12.56c.02 2.14 1.88 2.85 1.9 2.86-.02.05-.3 1.03-.98 2.04-.59.88-1.2 1.76-2.16 1.78-.94.02-1.24-.57-2.31-.57-1.08 0-1.42.55-2.31.59-.93.04-1.64-.95-2.23-1.82-1.21-1.76-2.13-4.97-.89-7.13.62-1.07 1.72-1.75 2.91-1.77.91-.02 1.77.62 2.33.62.56 0 1.61-.77 2.72-.66.46.02 1.77.19 2.61 1.43-.07.04-1.56.91-1.59 2.63ZM14.6 6.73c.48-.58.8-1.39.71-2.2-.69.03-1.52.46-2.01 1.04-.44.51-.82 1.34-.72 2.12.77.06 1.55-.39 2.02-.96Z"/></svg>;
}

function AuthPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [resetMode, setResetMode] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const showPasswordRef = useRef(false);
  const setPasswordVisibility = (visible: boolean) => { showPasswordRef.current = visible; setShowPassword(visible); };
  const [loginCooldown, setLoginCooldown] = useState(0);
  const [remember, setRemember] = useState(getRememberMe);
  const [busy, setBusy] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [authBounceFailed, setAuthBounceFailed] = useState(() => consumeAuthBounceStop());
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const captchaRef = useRef<HTMLDivElement>(null);
  const [appleAvailable, setAppleAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key || Capacitor.isNativePlatform()) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    void fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((settings: { external?: { apple?: boolean } } | null) => {
        if (!controller.signal.aborted) setAppleAvailable(settings?.external?.apple === true);
      })
      .catch(() => { if (!controller.signal.aborted) setAppleAvailable(false); })
      .finally(() => window.clearTimeout(timeout));
    return () => { controller.abort(); window.clearTimeout(timeout); };
  }, []);
  const captchaOnWeb = !Capacitor.isNativePlatform() &&
    !["localhost", "127.0.0.1", "::1"].includes(window.location.hostname) &&
    Boolean(import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim());
  const resetCaptcha = () => { setCaptchaToken(""); setCaptchaReset((value) => value + 1); };
  const captchaOptions = captchaToken ? { captchaToken } : {};
  const ensureCaptcha = () => {
    if (!captchaOnWeb || captchaToken) return true;
    captchaRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    toast.error("Önce güvenlik doğrulamasını tamamla.");
    return false;
  };
  useEffect(() => {
    const input = passwordInputRef.current;
    if (!input) return;
    const observer = new MutationObserver(() => {
      if (input.type === "text" && !showPasswordRef.current) {
        input.type = "password";
        input.value = "";
        setPassword("");
      }
    });
    observer.observe(input, { attributes: true, attributeFilter: ["type"] });
    return () => observer.disconnect();
  }, [mode, resetMode]);
  useEffect(() => {
    if (mode !== "login" || resetMode) return;
    const read = () => {
      const key = `login-attempts:${email.trim().toLowerCase()}`;
      try {
        const state = safeJsonParse<{ failures?: number; until?: number } | null>(localStorage.getItem(key) || "null");
        if (state?.failures && (state.until ?? 0) > 0 && (state.until ?? 0) <= Date.now()) localStorage.setItem(key, JSON.stringify({ failures: state.failures, until: 0 }));
        setLoginCooldown(state?.failures && (state.until ?? 0) > Date.now() ? Math.ceil(((state.until ?? 0) - Date.now()) / 1000) : 0);
      } catch { setLoginCooldown(0); }
    };
    read();
    const timer = window.setInterval(read, 1000);
    return () => window.clearInterval(timer);
  }, [mode, resetMode, email]);

  useEffect(() => {
    // OAuth can return through browser back/forward cache or an external auth
    // app. Restore the form's interactive state whenever this page is visible.
    const restoreForm = () => setBusy(false);
    const onVisibility = () => {
      if (document.visibilityState === "visible") restoreForm();
    };
    window.addEventListener("pageshow", restoreForm);
    window.addEventListener("focus", restoreForm);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pageshow", restoreForm);
      window.removeEventListener("focus", restoreForm);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    // Supabase returns auth failures in the query string or URL fragment.
    // Explain expired one-time links distinctly from a bad password, then
    // remove the provider's error payload so refresh/back cannot replay it.
    const params = new URLSearchParams(
      `${window.location.search.replace(/^\?/, "")}&${window.location.hash.replace(/^#/, "")}`,
    );
    const errorCode = params.get("error_code") ?? params.get("error");
    if (!errorCode && !params.has("error_description")) return;

    const detail = (params.get("error_description") ?? "").toLocaleLowerCase("en-US");
    if (errorCode === "otp_expired" || /link is invalid or has expired/.test(detail)) {
      toast.error("Bu e-posta bağlantısının süresi dolmuş veya daha önce kullanılmış. Yeni bağlantı iste; Google ile giriş için bu bağlantıya gerek yok.");
    } else if (errorCode === "access_denied") {
      toast.error("Google girişi tamamlanmadı. Tekrar deneyebilir veya e-posta ile giriş yapabilirsin.");
    } else {
      toast.error("Giriş bağlantısı doğrulanamadı. Yeni bir bağlantı isteyip tekrar deneyin.");
    }
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearAuthBounce();
    setAuthBounceFailed(false);
    const address = email.trim().toLowerCase();
    const attemptKey = `login-attempts:${address}`;
    if (mode === "login") {
      try {
        const state = safeJsonParse<{ failures?: number; until?: number } | null>(localStorage.getItem(attemptKey) || "null");
        if (state?.failures && (state.until ?? 0) > Date.now()) return;
      } catch { /* Ignore malformed local state and proceed with server auth. */ }
    }
    if (resetMode) {
      if (!/^\S+@\S+\.\S+$/.test(address)) { toast.error("E-posta adresini kontrol et."); return; }
      if (!ensureCaptcha()) return;
      setBusy(true);
      try {
        // Keep the callback on the exact origin where PKCE started; storage is origin-scoped.
        const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: authRedirectTo("/auth/reset-password"), ...captchaOptions });
        if (error) throw error;
        setResetEmailSent(true);
      } catch (error) {
        console.error("Password reset request failed", error);
        toast.error("Bağlantı gönderilemedi. Biraz sonra tekrar dene; sorun sürerse destekle iletişime geç.");
      } finally {
        setBusy(false);
        resetCaptcha();
      }
      return;
    }
    if (mode === "signup") {
      if (!/^\S+@\S+\.\S+$/.test(address)) { toast.error("Geçerli bir e-posta adresi girin."); return; }
      if (firstName.trim().length < 2 || lastName.trim().length < 2) { toast.error("Ad ve soyad alanlarını doldurun."); return; }
      if (password.length < 12) { toast.error("Şifren en az 12 karakter olmalı."); return; }
      if (!acceptedPrivacy || !acceptedTerms) { toast.error("Kayıt için gizlilik bilgilendirmesini ve kullanım şartlarını onaylayın."); return; }
    } else if (legacy) {
      const username = normalizeUsername(address);
      if (!USERNAME_RE.test(username)) { toast.error("Geçerli kullanıcı adını girin."); return; }
      if (!password) { toast.error("Şifreni girin."); return; }
    } else {
      if (!/^\S+@\S+\.\S+$/.test(address)) { toast.error("Geçerli bir e-posta adresi girin."); return; }
      if (!password) { toast.error("Şifreni girin."); return; }
    }

    if (!ensureCaptcha()) return;
    const submittedPassword = password;
    setPassword("");
    setPasswordVisibility(false);
    setBusy(true);
    setRememberMe(remember);
    try {
      if (mode === "signup") {
        const fullName = `${firstName.trim()} ${lastName.trim()}`;
        const { data, error } = await supabase.auth.signUp({
          email: address,
          password: submittedPassword,
          options: {
            ...captchaOptions,
            data: { full_name: fullName, display_name: fullName, privacy_notice_version: PRIVACY_NOTICE_VERSION, privacy_notice_acknowledged: acceptedPrivacy, terms_version: TERMS_VERSION, terms_accepted: acceptedTerms, legal_accepted_at: new Date().toISOString() },
            emailRedirectTo: authRedirectTo("/auth/callback"),
          },
        });
        if (error) throw error;
        if (data.session) {
          await navigate({ to: "/panel", replace: true });
        } else {
          setConfirmationSent(true);
          setPassword("");
        }
      } else {
        const loginEmail = legacy ? usernameToEmail(normalizeUsername(address)) : address;
        const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: submittedPassword, options: captchaOptions });
        if (error) throw error;
        localStorage.removeItem(attemptKey);
        setPassword("");
        setPasswordVisibility(false);
        await navigate({ to: "/panel", replace: true });
      }
    } catch (error) {
      const captchaFailed = error instanceof Error && /captcha|turnstile/i.test(error.message);
      if (captchaFailed) {
        toast.error("Güvenlik doğrulaması tamamlanamadı. Doğrulamayı yenileyip tekrar dene.");
        return;
      }
      if (mode === "login") {
        const message = error instanceof Error ? error.message.toLocaleLowerCase("en-US") : "";
        const rateLimited = error !== null && typeof error === "object" && "status" in error && Number(error.status) === 429;
        setPassword("");
        setPasswordVisibility(false);
        if (!rateLimited && /invalid login credentials|invalid_grant|email not confirmed/.test(message)) {
          try {
            const previous = safeJsonParse<{ failures?: number } | null>(localStorage.getItem(attemptKey) || "null");
            const failures = (previous?.failures ?? 0) + 1;
            const backoffMs = failures >= 5 ? Math.min(15 * 60_000, 60_000 * 2 ** Math.floor((failures - 5) / 2)) : 0;
            localStorage.setItem(attemptKey, JSON.stringify({ failures, until: backoffMs ? Date.now() + backoffMs : 0 }));
          } catch { /* Server-side rate limiting remains authoritative. */ }
        }
        if (rateLimited) {
          toast.error("Çok fazla giriş denemesi yapıldı. Birkaç dakika bekleyip yeniden deneyin.");
        } else if (/invalid login credentials|invalid_grant|email not confirmed/.test(message)) {
          toast.error("Giriş doğrulanamadı. E-posta/şifreyi kontrol et; hesabını Google ile açtıysan Google ile devam et veya ‘Şifremi unuttum’ seçeneğini kullan.");
        } else {
          toast.error("Giriş yapılamadı. Bağlantını kontrol edip tekrar dene.");
        }
      } else {
        setPassword("");
        setPasswordVisibility(false);
        toast.error("Hesap oluşturulamadı. E-posta adresini ve bilgilerini kontrol et.");
      }
    } finally {
      setBusy(false);
      resetCaptcha();
    }
  }

  async function continueWith(provider: "google" | "apple") {
    clearAuthBounce();
    setAuthBounceFailed(false);
    setBusy(true);
    setRememberMe(remember);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: authRedirectTo("/auth/callback"),
          skipBrowserRedirect: true,
          ...(provider === "google" ? { queryParams: { prompt: "select_account" } } : { scopes: "email name" }),
        },
      });
      if (error) throw error;
      if (!data.url) throw new Error("oauth_redirect_missing");
      if (Capacitor.isNativePlatform()) await Browser.open({ url: data.url });
      else window.location.assign(data.url);
      // Fallback for browsers that block the redirect without firing focus or
      // visibility events. The timeout naturally disappears on full navigation.
      window.setTimeout(() => setBusy(false), 15_000);
    } catch (error) {
      const message = error instanceof Error ? error.message.toLocaleLowerCase("en-US") : "";
      if (/unsupported provider|provider is not enabled|validation_failed/.test(message)) {
        toast.error(`${provider === "google" ? "Google" : "Apple"} girişi Supabase'te etkin değil. Sağlayıcıyı açıp OAuth Client ID ve Client Secret eklemek gerekiyor.`);
      } else {
        toast.error(`${provider === "google" ? "Google" : "Apple"} ile giriş başlatılamadı. Lütfen ayarları ve yönlendirme adresini kontrol edin.`);
      }
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell relative isolate min-h-dvh overflow-hidden bg-background text-foreground selection:bg-primary/30">
      <div aria-hidden="true" className="auth-orbit pointer-events-none absolute -left-48 -top-56 size-[38rem] rounded-full" />
      <div aria-hidden="true" className="auth-orbit auth-orbit-secondary pointer-events-none absolute -bottom-72 right-[-8rem] size-[42rem] rounded-full" />
      <div className="relative mx-auto grid min-h-dvh w-full max-w-[1440px] grid-cols-1 lg:grid-cols-[minmax(0,1fr)_520px]">
        <aside className="auth-intro relative hidden flex-col justify-between overflow-hidden px-12 py-10 lg:flex xl:px-20 xl:py-12">
          <svg className="auth-contours" viewBox="0 0 600 600" aria-hidden="true" focusable="false">
            {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx="440" cy="290" rx={85 + i * 18} ry={145 + i * 19} transform="rotate(32 440 290)" fill="none" stroke="currentColor" strokeWidth="1"/>)}
          </svg>
          <div className="relative flex items-center gap-3">
            <AuthBrandMark />
            <div><p className="text-lg font-bold tracking-tight">Yevmiye &amp; Finans</p><p className="text-xs text-muted-foreground">{t("İş ve finans yönetimi")}</p></div>
          </div>
          <div className="relative max-w-xl py-12">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{APP_NAME} · İş ve finans yönetimi</p>
            <h2 className="font-display text-5xl font-semibold leading-[1.08] tracking-[-0.045em] xl:text-6xl">{t("İşini sahada")}<br/><span className="text-primary">{t("yönet, hesabını gör.")}</span></h2>
            <p className="mt-6 max-w-lg text-base leading-7 text-slate-300">{t("Müşteri, iş, tahsilat ve gider kayıtlarını tek bir çalışma alanında takip et.")}</p>
            <div className="mt-10 grid max-w-lg grid-cols-2 gap-x-8 gap-y-5">
              <div className="auth-feature-card border-t border-white/[0.12] pt-4"><p className="text-sm font-semibold">{t("İş yönetimi")}</p><p className="mt-1 text-sm leading-6 text-slate-400">{t("İş takibi, müşteri geçmişi ve ekip planı")}</p></div>
              <div className="auth-feature-card border-t border-white/[0.12] pt-4"><p className="text-sm font-semibold">{t("Günlük hesap")}</p><p className="mt-1 text-sm leading-6 text-slate-400">{t("Tahsilat, gider, banka ve taksitler")}</p></div>
            </div>
            <p className="mt-7 max-w-lg border-t border-white/[0.12] pt-5 text-sm leading-6 text-slate-300">{t("Takvim, müşteri ve hesap kayıtları aynı çalışma alanında.")}</p>
          </div>
          <div className="relative flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-emerald-400"/>{t("Güvenli oturum · Kayıtların hesabına özel")}</div>
        </aside>

        <div className="flex min-h-dvh items-center justify-center px-6 py-10 sm:px-8 sm:py-12">
          <section className="auth-card relative w-full max-w-[440px] overflow-visible rounded-2xl border border-border p-7 sm:p-9">
            {authBounceFailed && <p role="alert" className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">Oturum doğrulanamadı, yeniden dene</p>}
            <div className="mb-4 flex justify-end"><LanguageSelect/></div>
            <div className="relative mb-7 flex items-center justify-between gap-4 sm:mb-8 lg:hidden">
              <div className="flex items-center gap-3"><AuthBrandMark /><div><p className="text-lg font-bold tracking-tight">{APP_NAME}</p><p className="text-xs text-muted-foreground">{t("İş ve finans yönetimi")}</p></div></div>
              <ShieldCheck className="size-5 text-primary" aria-label="Hesap güvenliği"/>
            </div>

            {confirmationSent ? (
              <div className="space-y-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-5 text-center">
                <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400"><Check className="size-6"/></div>
                <h1 className="text-xl font-bold">{t("E-postanı doğrula")}</h1>
                <p className="text-sm leading-relaxed text-muted-foreground">Hesabı etkinleştirmek için <strong className="break-all text-foreground">{email.trim()}</strong> adresine gönderilen bağlantıyı aç.</p>
                <Button variant="outline" className="w-full" onClick={() => { setConfirmationSent(false); setMode("login"); }}>{t("Giriş ekranına dön")}</Button>
              </div>
            ) : (
              <>
                <div className="relative mb-6"><h1 className="font-display text-3xl font-bold tracking-tight sm:text-[2rem]">{t(resetMode ? "Şifreni yenile" : mode === "login" ? "Hesabına giriş yap" : "Hesap oluştur")}</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">{t(resetMode ? "E-postana gelen bağlantıyı açıp yeni şifreni belirle." : mode === "login" ? "İşlerine ve kayıtlarına kaldığın yerden devam et." : "İşletme hesabını oluştur, kayıtlarını tek yerde tut.")}</p></div>
                {resetMode && resetEmailSent && <div role="status" className="mb-4 rounded-2xl border border-primary/25 bg-primary/[0.07] p-4 text-sm"><p className="font-semibold text-foreground">E-posta kutunu kontrol et</p><p className="mt-1 leading-relaxed text-muted-foreground">Eğer bu adres kayıtlıysa şifre yenileme bağlantısını gönderdik. Gelen Kutusu’nda görünmezse Spam klasörüne bak. Bağlantıyı aynı cihaz ve tarayıcıda aç; yeni parola bu uygulamada açılan ekranda sorulacak.</p><button type="button" className="mt-3 text-xs font-semibold text-primary underline-offset-4 hover:underline" onClick={() => setResetEmailSent(false)}>E-posta adresini değiştir veya yeniden iste</button></div>}

                {!resetMode && <div className={`grid grid-cols-1 gap-2.5 ${Capacitor.isNativePlatform() ? "" : "sm:grid-cols-2"}`}>
                  <Button type="button" variant="outline" className="h-12 w-full min-w-0 rounded-xl border-white/10 bg-white/[0.045] text-[13px] leading-tight transition hover:border-white/20 hover:bg-white/[0.08] sm:text-sm" onClick={() => void continueWith("google")} disabled={busy}><GoogleMark/><span>Google ile devam et</span></Button>
                  {!Capacitor.isNativePlatform() && appleAvailable === true && <Button type="button" variant="outline" className="h-12 w-full min-w-0 rounded-xl border-white/10 bg-white/[0.045] text-[13px] leading-tight transition hover:border-white/20 hover:bg-white/[0.08] sm:text-sm" onClick={() => void continueWith("apple")} disabled={busy}><AppleMark/><span>Apple ile devam et</span></Button>}
                </div>}
                {!resetMode && appleAvailable === false && <p className="mt-2 text-xs text-muted-foreground">Apple ile giriş şu anda etkin değil. Google veya e-posta ile devam edebilirsin.</p>}
                {!resetMode && <div className="my-6 flex items-center gap-3"><span className="h-px flex-1 bg-white/10"/><span className="text-[11px] font-medium text-muted-foreground">veya e-posta ile</span><span className="h-px flex-1 bg-white/10"/></div>}

                <form onSubmit={(event) => void submit(event)} className="space-y-4">
                  {!resetMode && mode === "signup" && <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2"><Label htmlFor="first-name">{t("Ad")}</Label><Input id="first-name" autoComplete="given-name" maxLength={80} value={firstName} onChange={(e) => setFirstName(e.target.value)} required className="h-12 rounded-xl border-white/10 bg-black/20 focus-visible:ring-primary/40"/></div>
                    <div className="space-y-2"><Label htmlFor="last-name">{t("Soyad")}</Label><Input id="last-name" autoComplete="family-name" maxLength={80} value={lastName} onChange={(e) => setLastName(e.target.value)} required className="h-12 rounded-xl border-white/10 bg-black/20 focus-visible:ring-primary/40"/></div>
                  </div>}
                  <div className="space-y-2"><Label htmlFor="email">{t(legacy && mode === "login" && !resetMode ? "Eski kullanıcı adı" : "E-posta adresi")}</Label><div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input id="email" type={mode === "signup" || resetMode ? "email" : "text"} inputMode={legacy && !resetMode ? "text" : "email"} autoCapitalize="none" autoComplete={mode === "login" ? "username" : "email"} placeholder={legacy && mode === "login" && !resetMode ? t("eski kullanıcı adın") : "adiniz@gmail.com"} maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required className="h-12 rounded-xl border-white/10 bg-black/20 pl-11 focus-visible:ring-primary/40"/></div></div>
                  {!resetMode && <div className="space-y-2"><div className="flex items-center justify-between"><Label htmlFor="password">{t("Şifre")}</Label>{mode === "signup" && <span className="text-[11px] text-muted-foreground">{t("En az 12 karakter")}</span>}</div><div className="relative"><LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input ref={passwordInputRef} id="password" type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "signup" ? 12 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required className="h-12 rounded-xl border-white/10 bg-black/20 pl-11 pr-11 focus-visible:ring-primary/40"/><button type="button" aria-label={t(showPassword ? "Şifreyi gizle" : "Şifreyi göster")} aria-pressed={showPassword} onClick={() => setPasswordVisibility(!showPasswordRef.current)} className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-white/[0.07] hover:text-foreground">{showPassword ? <EyeOff className="size-4"/> : <Eye className="size-4"/>}</button></div></div>}
                  {!resetMode && mode === "login" && !legacy && <button type="button" onClick={() => setResetMode(true)} className="-mt-1 text-left text-xs font-medium text-primary hover:underline">{t("Şifremi unuttum")}</button>}
                  {!resetMode && mode === "signup" && <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.025] p-3 text-xs leading-relaxed"><label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={acceptedPrivacy} onChange={(event) => setAcceptedPrivacy(event.target.checked)} required/><span><Link to="/gizlilik" className="font-semibold text-primary underline">KVKK aydınlatma metnini</Link> okudum; gerekli veri işleme hakkında bilgilendirildim.</span></label><label className="mt-2 flex items-start gap-2"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} required/><span><Link to="/kullanim-sartlari" className="font-semibold text-primary underline">Kullanım şartlarını</Link> kabul ediyorum.</span></label></div>}
                  {!resetMode && <label className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 text-sm transition-colors ${remember ? "border-primary/30 bg-primary/[0.07]" : "border-white/10 bg-white/[0.025] hover:bg-white/[0.045]"}`}><input type="checkbox" className="size-4 shrink-0 accent-primary" checked={remember} onChange={(e) => setRemember(e.target.checked)}/><span className="min-w-0 flex-1 font-medium">{t("Beni hatırla")}</span></label>}
                  {captchaOnWeb && <div ref={captchaRef} className="space-y-2"><p className="text-xs text-muted-foreground">Güvenlik doğrulamasını tamamla.</p><TurnstileCaptcha onToken={setCaptchaToken} resetKey={captchaReset}/></div>}
                  <Button type="submit" className="min-h-11 w-full bg-primary text-base font-semibold text-primary-foreground transition hover:-translate-y-0.5 hover:brightness-105" disabled={busy || loginCooldown > 0}>{busy ? <Loader2 className="animate-spin"/> : <>{t(resetMode ? "Yenileme bağlantısı gönder" : mode === "login" ? loginCooldown > 0 ? `Tekrar dene (${loginCooldown} sn)` : "Giriş yap" : "Hesap oluştur")}<ArrowRight/></>}</Button>
                </form>
                {!resetMode && <div className="mt-4"><InstallButton/></div>}

                {resetMode ? <button type="button" onClick={() => { setResetMode(false); setResetEmailSent(false); }} className="mt-4 w-full text-center text-sm font-medium text-primary hover:underline">Giriş ekranına dön</button> : <>
                  {mode === "login" && <button type="button" onClick={() => setLegacy((value) => !value)} className="mt-4 w-full text-center text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">{t(legacy ? "E-posta ile girişe dön" : "Eski kullanıcı adıyla açılmış hesabım var")}</button>}
                  <div className="mt-7 border-t border-white/[0.08] pt-5 text-center"><span className="text-sm text-muted-foreground">{t(mode === "login" ? "İlk kez mi kullanıyorsun?" : "Zaten hesabın var mı?")}</span><button type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setLegacy(false); setResetMode(false); setPassword(""); }} className="ml-1.5 text-sm font-semibold text-primary hover:underline">{t(mode === "login" ? "Hesap oluştur" : "Giriş yap")}</button></div>
                  {!Capacitor.isNativePlatform() && <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">{t("Google ve Apple girişi, kendi sağlayıcı ekranlarında tamamlanır.")}</p>}
                  <nav aria-label="Yasal bilgiler" className="mt-5 flex justify-center gap-4 border-t border-white/[0.08] pt-4 text-xs text-muted-foreground">
                    <Link to="/gizlilik" className="underline-offset-4 hover:text-foreground hover:underline">Gizlilik ve KVKK</Link>
                    <Link to="/kullanim-sartlari" className="underline-offset-4 hover:text-foreground hover:underline">Kullanım şartları</Link>
                  </nav>
                </>}
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
