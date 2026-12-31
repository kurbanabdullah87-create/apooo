import { LegalConsentFields } from "@/components/app/LegalConsent";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, Loader2, LockKeyhole, Mail, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/config/app";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InstallButton } from "@/components/app/InstallButton";
import { TurnstileCaptcha } from "@/components/app/TurnstileCaptcha";
import { turnstileSiteKey } from "@/config/turnstile";
import { supabase } from "@/integrations/supabase/client";
import { safeJsonParse } from "@/lib/security/appGuard";
import { LanguageSelect, useLanguage } from "@/lib/language";
import { getRememberMe, setRememberMe } from "@/integrations/supabase/rememberedAuthStorage";
import { normalizeUsername, USERNAME_RE, usernameToEmail } from "@/lib/username";
import { getAuthenticatedUserWithin } from "@/lib/auth-bounded";
import { authRedirectTo } from "@/lib/auth-redirect";
import { useAuthProviders } from "@/lib/auth-providers";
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
  const providers = useAuthProviders();
  const captchaConfigured = Boolean(turnstileSiteKey);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [resetMode, setResetMode] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [apprentice, setApprentice] = useState(false);
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const showPasswordRef = useRef(false);
  const setPasswordVisibility = (visible: boolean) => { showPasswordRef.current = visible; setShowPassword(visible); };
  const [loginCooldown, setLoginCooldown] = useState(0);
  const [remember, setRemember] = useState(getRememberMe);
  const [busy, setBusy] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [authBounceFailed, setAuthBounceFailed] = useState(() => consumeAuthBounceStop());
  const [resetEmailSent, setResetEmailSent] = useState(false);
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
      if (captchaConfigured && !captchaToken) { toast.error("Güvenlik doğrulamasını tamamla."); return; }
      setBusy(true);
      try {
        // Keep the callback on the exact origin where PKCE started; storage is origin-scoped.
        const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: authRedirectTo("/auth/reset-password"), ...(captchaToken ? { captchaToken } : {}) });
        if (error) throw error;
        setResetEmailSent(true);
      } catch (error) {
        console.error("Password reset request failed", error);
        toast.error("Bağlantı gönderilemedi. Biraz sonra tekrar dene; sorun sürerse destekle iletişime geç.");
      } finally {
        setBusy(false);
        setCaptchaReset((value) => value + 1);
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

    if (captchaConfigured && !captchaToken) { toast.error("Güvenlik doğrulamasını tamamla."); return; }
    const submittedPassword = password;
    setPassword("");
    setPasswordVisibility(false);
    setBusy(true);
    setRememberMe(remember);
    try {
      if (mode === "signup") {
        const fullName = `${firstName.trim()} ${lastName.trim()}`;
        saveSignupConsent(address);
        const { data, error } = await supabase.auth.signUp({
          email: address,
          password: submittedPassword,
          options: {
            ...(captchaToken ? { captchaToken } : {}),
            data: { full_name: fullName, display_name: fullName },
            emailRedirectTo: authRedirectTo("/auth/callback"),
          },
        });
        if (error) { clearSignupConsent(); throw error; }
        if (data.session) {
          await navigate({ to: "/panel", replace: true });
        } else {
          setConfirmationSent(true);
          setPassword("");
        }
      } else {
        const loginEmail = legacy ? usernameToEmail(normalizeUsername(address)) : address;
        const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: submittedPassword, options: captchaToken ? { captchaToken } : {} });
        if (error) throw error;
        localStorage.removeItem(attemptKey);
        setPassword("");
        setPasswordVisibility(false);
        await navigate({ to: apprentice ? "/odemelerim" : "/panel", replace: true });
      }
    } catch (error) {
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
        if (error && typeof error === "object" && "code" in error && error.code === "captcha_failed") {
          toast.error("Güvenlik doğrulaması başarısız oldu. Doğrulamayı yenileyip tekrar deneyin.");
        } else if (rateLimited) {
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
      setCaptchaReset((value) => value + 1);
    }
  }

  async function continueWith(provider: "google" | "apple") {
    if (mode === "signup" && (!acceptedPrivacy || !acceptedTerms)) {
      toast.error("Devam etmek için yasal metinleri onaylayın."); return;
    }
    clearAuthBounce();
    setAuthBounceFailed(false);
    setBusy(true);
    setRememberMe(remember);
    try {
      if (mode === "signup") saveSignupConsent(`oauth:${provider}`);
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
      if (mode === "signup") clearSignupConsent();
      const message = error instanceof Error ? error.message.toLocaleLowerCase("en-US") : "";
      if (/unsupported provider|provider is not enabled|validation_failed/.test(message)) {
        toast.error(`${provider === "google" ? "Google" : "Apple"} girişi Supabase'te etkin değil. Sağlayıcıyı açıp OAuth Client ID ve Client Secret eklemek gerekiyor.`);
      } else {
        toast.error(`${provider === "google" ? "Google" : "Apple"} ile giriş başlatılamadı. Lütfen ayarları ve yönlendirme adresini kontrol edin.`);
      }
      setBusy(false);
    }
  }

  const providerButtons = <div className={`grid grid-cols-1 gap-2.5 ${Capacitor.isNativePlatform() ? "" : "sm:grid-cols-2"}`}>
    <Button type="button" variant="outline" className="h-12 w-full min-w-0 rounded-xl border-white/10 bg-white/[0.045] text-[13px] leading-tight transition hover:border-white/20 hover:bg-white/[0.08] sm:text-sm" onClick={() => void continueWith("google")} disabled={busy || providers.data?.google === false || (mode === "signup" && (!acceptedPrivacy || !acceptedTerms))}><GoogleMark/><span>Google ile devam et</span></Button>
    <Button type="button" variant="outline" className="h-12 w-full min-w-0 rounded-xl border-white/10 bg-white/[0.045] text-[13px] leading-tight transition hover:border-white/20 hover:bg-white/[0.08] sm:text-sm" onClick={() => void continueWith("apple")} disabled={busy || providers.data?.apple === false || (mode === "signup" && (!acceptedPrivacy || !acceptedTerms))}><AppleMark/><span>Apple ile devam et</span></Button>
  </div>;

  return (
    <main className="auth-shell relative isolate min-h-dvh overflow-hidden bg-background text-foreground selection:bg-primary/30">
      <div aria-hidden="true" className="auth-orbit pointer-events-none absolute -left-48 -top-56 size-[38rem] rounded-full" />
      <div aria-hidden="true" className="auth-orbit auth-orbit-secondary pointer-events-none absolute -bottom-72 right-[-8rem] size-[42rem] rounded-full" />
      <div className="relative mx-auto grid min-h-dvh w-full max-w-[1440px] grid-cols-1 lg:grid-cols-[minmax(0,1fr)_520px]">
        <aside className="auth-intro relative hidden flex-col justify-between overflow-hidden px-12 py-10 lg:flex xl:px-20 xl:py-12">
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
                <div className="relative mb-6"><h1 className="font-display text-3xl font-bold tracking-tight sm:text-[2rem]">{t(resetMode ? "Şifreni yenile" : mode === "login" ? "Hesabına giriş yap" : "Hesap oluştur")}</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">{t(resetMode ? "E-postana gelen bağlantıyı açıp yeni şifreni belirle." : mode === "login" ? "İşlerine ve kayıtlarına kaldığın yerden devam et." : "Hesabını oluştur. İşlerini, çalışanlarını ve ödemelerini aynı yerden takip et.")}</p></div>
                {resetMode && resetEmailSent && <div role="status" className="mb-4 rounded-2xl border border-primary/25 bg-primary/[0.07] p-4 text-sm"><p className="font-semibold text-foreground">E-posta kutunu kontrol et</p><p className="mt-1 leading-relaxed text-muted-foreground">Eğer bu adres kayıtlıysa şifre yenileme bağlantısını gönderdik. Gelen Kutusu’nda görünmezse Spam klasörüne bak. Bağlantıyı aynı cihaz ve tarayıcıda aç; yeni parola bu uygulamada açılan ekranda sorulacak.</p><button type="button" className="mt-3 text-xs font-semibold text-primary underline-offset-4 hover:underline" onClick={() => setResetEmailSent(false)}>E-posta adresini değiştir veya yeniden iste</button></div>}

                {!resetMode && !apprentice && mode === "login" && <div className="space-y-3">{providerButtons}</div>}
                {!resetMode && (providers.data?.apple === false || providers.data?.google === false) && <p role="status" className="mt-2 text-xs text-muted-foreground">{providers.data?.google === false ? t("Google ile giriş henüz etkinleştirilmedi.") : ""} {providers.data?.apple === false ? t("Apple ile giriş henüz etkinleştirilmedi.") : ""}</p>}
                {!resetMode && !apprentice && mode === "login" && <div className="my-6 flex items-center gap-3"><span className="h-px flex-1 bg-white/10"/><span className="text-[11px] font-medium text-muted-foreground">veya e-posta ile</span><span className="h-px flex-1 bg-white/10"/></div>}

                <form onSubmit={(event) => void submit(event)} className="space-y-4">
                  {!resetMode && mode === "signup" && <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2"><Label htmlFor="first-name">{t("Ad")}</Label><Input id="first-name" autoComplete="given-name" maxLength={80} value={firstName} onChange={(e) => setFirstName(e.target.value)} required className="h-12 rounded-xl border-white/10 bg-black/20 focus-visible:ring-primary/40"/></div>
                    <div className="space-y-2"><Label htmlFor="last-name">{t("Soyad")}</Label><Input id="last-name" autoComplete="family-name" maxLength={80} value={lastName} onChange={(e) => setLastName(e.target.value)} required className="h-12 rounded-xl border-white/10 bg-black/20 focus-visible:ring-primary/40"/></div>
                  </div>}
                  <div className="space-y-2"><Label htmlFor="email">{t(apprentice && mode === "login" && !resetMode ? "Kullanıcı adı" : legacy && mode === "login" && !resetMode ? "Eski kullanıcı adı" : "E-posta adresi")}</Label><div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input id="email" type={mode === "signup" || resetMode ? "email" : "text"} inputMode={legacy && !resetMode ? "text" : "email"} autoCapitalize="none" autoComplete={mode === "login" ? "username" : "email"} placeholder={legacy && mode === "login" && !resetMode ? t("eski kullanıcı adın") : "adiniz@gmail.com"} maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} required className="h-12 rounded-xl border-white/10 bg-black/20 pl-11 focus-visible:ring-primary/40"/></div></div>
                  {!resetMode && <div className="space-y-2"><div className="flex items-center justify-between"><Label htmlFor="password">{t("Şifre")}</Label>{mode === "signup" && <span className="text-[11px] text-muted-foreground">{t("En az 12 karakter")}</span>}</div><div className="relative"><LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input id="password" type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "signup" ? 12 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required className="h-12 rounded-xl border-white/10 bg-black/20 pl-11 pr-11 focus-visible:ring-primary/40"/><button type="button" aria-label={t(showPassword ? "Şifreyi gizle" : "Şifreyi göster")} aria-pressed={showPassword} onClick={() => setPasswordVisibility(!showPasswordRef.current)} className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-white/[0.07] hover:text-foreground">{showPassword ? <EyeOff className="size-4"/> : <Eye className="size-4"/>}</button></div></div>}
                  {!resetMode && mode === "login" && !legacy && <button type="button" onClick={() => setResetMode(true)} className="-mt-1 text-left text-xs font-medium text-primary hover:underline">{t("Şifremi unuttum")}</button>}

                  {!resetMode && <label className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 text-sm transition-colors ${remember ? "border-primary/30 bg-primary/[0.07]" : "border-white/10 bg-white/[0.025] hover:bg-white/[0.045]"}`}><input type="checkbox" className="size-4 shrink-0 accent-primary" checked={remember} onChange={(e) => setRemember(e.target.checked)}/><span className="min-w-0 flex-1 font-medium">{t("Beni hatırla")}</span></label>}
                  {!resetMode && mode === "signup" && <LegalConsentFields privacy={acceptedPrivacy} terms={acceptedTerms} setPrivacy={setAcceptedPrivacy} setTerms={setAcceptedTerms}/>}
                  {captchaConfigured && <TurnstileCaptcha key={`${mode}-${resetMode}`} onToken={setCaptchaToken} resetKey={captchaReset}/>}
                  <Button type="submit" className="h-12 w-full rounded-xl bg-gradient-to-r from-primary to-emerald-400 text-base font-semibold text-slate-950 shadow-lg shadow-primary/20 transition hover:-translate-y-0.5 hover:brightness-105" disabled={busy || loginCooldown > 0 || (captchaConfigured && !captchaToken) || (!resetMode && mode === "signup" && (!acceptedPrivacy || !acceptedTerms))}>{busy ? <Loader2 className="animate-spin"/> : <>{t(resetMode ? "Yenileme bağlantısı gönder" : mode === "login" ? loginCooldown > 0 ? `Tekrar dene (${loginCooldown} sn)` : "Giriş yap" : "Hesap oluştur")}<ArrowRight/></>}</Button>
                </form>
                {!resetMode && mode === "signup" && <><div className="my-5 flex items-center gap-3"><span className="h-px flex-1 bg-white/10"/><span className="text-xs font-medium text-muted-foreground">{t("veya")}</span><span className="h-px flex-1 bg-white/10"/></div>{providerButtons}</>}
                {!resetMode && <div className="mt-4"><InstallButton/></div>}

                {resetMode ? <button type="button" onClick={() => { setResetMode(false); setResetEmailSent(false); }} className="mt-4 w-full text-center text-sm font-medium text-primary hover:underline">Giriş ekranına dön</button> : <>
                  {mode === "login" && <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3">
                    <button type="button" onClick={() => {
                      setApprentice(!apprentice); setLegacy(!apprentice); setEmail(""); setPassword(""); setLoginCooldown(0);
                    }} className="min-h-11 w-full rounded-lg border border-primary/30 px-3 text-sm font-semibold text-primary hover:bg-primary/10">
                      {t(apprentice ? "E-posta ile girişe dön" : "Çırak / eleman girişi")}
                    </button>
                    <p className="mt-2 text-center text-xs leading-relaxed text-muted-foreground">{t(apprentice ? "Ustanın oluşturduğu kullanıcı adı ve şifreyle giriş yap." : "Çırak hesabını işletme sahibi, Ayarlar bölümünden oluşturur.")}</p>
                    {!apprentice && <button type="button" onClick={() => setLegacy((value) => !value)} className="mt-2 min-h-9 w-full text-center text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">{t(legacy ? "E-posta ile girişe dön" : "Eski kullanıcı adıyla açılmış hesabım var")}</button>}
                  </div>}
                  <div className="mt-7 border-t border-white/[0.08] pt-5 text-center"><span className="text-sm text-muted-foreground">{t(mode === "login" ? "İlk kez mi kullanıyorsun?" : "Zaten hesabın var mı?")}</span><button type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setLegacy(false); setApprentice(false); setResetMode(false); setPassword(""); setEmail(""); }} className="ml-1.5 text-sm font-semibold text-primary hover:underline">{t(mode === "login" ? "Hesap oluştur" : "Giriş yap")}</button></div>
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
import { saveSignupConsent, clearSignupConsent } from "@/lib/legal-intent";
