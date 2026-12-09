import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Preferences } from "@capacitor/preferences";
import { LANGUAGE_LOCALES } from "@/lib/locale";

export const LANGUAGES = [
  ["tr", "Türkçe"], ["en", "English"], ["de", "Deutsch"], ["fr", "Français"],
  ["es", "Español"], ["it", "Italiano"], ["ar", "العربية"], ["ru", "Русский"],
  ["nl", "Nederlands"], ["pt", "Português"], ["zh", "中文"],
] as const;
export type Language = typeof LANGUAGES[number][0];
const STORAGE_KEY = "saha-language";
function getInitialLanguage(): Language {
  if (typeof window === "undefined") return "tr";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (validLanguage(saved)) return saved;
  } catch { /* Use the default language when storage is unavailable. */ }
  return "tr";
}
const messages: Partial<Record<Language, Record<string, string>>> = {
  en: {
    "İş ve finans yönetimi":"Work and finance management","İşini sahada":"Manage your work","yönet, hesabını gör.":"in the field, see your finances.",
    "Müşteri, iş, tahsilat ve gider kayıtlarını tek bir çalışma alanında takip et.":"Track customers, jobs, payments, and expenses in one workspace.",
    "Saha işleri":"Field work","İş takibi, müşteri geçmişi ve ekip planı":"Job tracking, customer history, and team planning",
    "Günlük hesap":"Daily finances","Tahsilat, gider, banka ve taksitler":"Payments, expenses, banking, and installments",
    "Takvim, müşteri ve hesap kayıtları aynı çalışma alanında.":"Keep schedules, customers, and finances together.",
    "Güvenli oturum · Kayıtların hesabına özel":"Secure sign-in · Your records stay in your account",
    "Hesabına giriş yap":"Sign in","Hesap oluştur":"Create account","İşlerine ve kayıtlarına kaldığın yerden devam et.":"Pick up where you left off.",
    "İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"Create your business account and keep records in one place.",
    "E-posta":"Email","Şifre":"Password","Şifreni yenile":"Reset password","Şifreni unuttum":"Forgot password",
    "Beni hatırla":"Remember me","Giriş yap":"Sign in","İlk kez mi kullanıyorsun?":"New here?","Zaten hesabın var mı?":"Already have an account?",
    "E-posta ile girişe dön":"Sign in with email","Google ve Apple girişi, kendi sağlayıcı ekranlarında tamamlanır.":"Google and Apple sign-in continue with their providers.",
    "E-postanı doğrula":"Verify your email","Giriş ekranına dön":"Back to sign in",
    "Panel":"Dashboard","İşler":"Jobs","Cari":"Customers","Yevmiye":"Daily log","Ekipman":"Equipment","Döviz":"Exchange rates",
    "Banka":"Banking","Borç ve taksitler":"Debts and installments","Giderler":"Expenses","Randevular":"Appointments","Raporlar":"Reports",
    "Maliyet":"Costing","Alım ve stok":"Purchases and stock","Puantaj":"Timesheets","Hava":"Weather","Müzik":"Music","Ayarlar":"Settings","Premium":"Premium",
    "Bu bölüme erişiminiz kısıtlı":"Access to this section is restricted","Bu bölüm hesabınız için yönetici tarafından kapatılmış. Erişim gerekiyorsa lütfen yetkili ile iletişime geçin.":"An administrator has disabled this section for your account. Please contact your administrator if you need access.",
    "Yönetici · yetkili hesaplar":"Administrator · authorized accounts","Bölüm izinlerini düzenle":"Manage section access","Erişimi kapat":"Disable access","Erişimi aç":"Enable access","Yetki kaydını sil":"Delete access record","Yetkiyi yenile":"Resync access",
    "Ad":"First name","Soyad":"Last name","E-posta adresi":"Email address","Eski kullanıcı adı":"Legacy username","eski kullanıcı adın":"your old username","Kullanıcı adın":"your username",
    "En az 12 karakter":"At least 12 characters","Şifreyi gizle":"Hide password","Şifreyi göster":"Show password","Yenileme bağlantısı gönder":"Send reset link",
    "Eski kullanıcı adıyla açılmış hesabım var":"I have an older username account","E-postana gelen bağlantıyı açıp yeni şifreni belirle.":"Open the link in your email to choose a new password.",
    "Uygulama dili":"App language","Kaydet":"Save","Geri":"Back","İleri":"Next","Kapat":"Close","Ara":"Search","Filtrele":"Filter","Temizle":"Clear","Ekle":"Add","Düzenle":"Edit","Sil":"Delete","Onayla":"Confirm","Vazgeç":"Cancel","Yükleniyor":"Loading","İşlem başarısız":"The operation failed","İşlem tamamlandı":"The operation is complete",
    "Ödendi":"Paid","Bekliyor":"Pending","Tamamlandı":"Completed","İptal":"Cancelled","Borçlu":"Owes money","Hesap Kapandı":"Account settled","Tam Gün":"Full day","Yarım Gün":"Half day","Saatlik":"Hourly","Mesai":"Overtime","Aktif":"Active","Bakım Yaklaştı":"Maintenance due","Bugün":"Today","Dün":"Yesterday","Bu Hafta":"This week","Bu Ay":"This month",
    "Ekran hazırlanıyor":"Preparing your screen","Kayıtların güvenle eşitleniyor":"Your records are syncing securely",
    "Müşteriyi düzenle":"Edit customer","Yeni müşteri":"New customer","Ad Soyad / Firma":"Full name / Business","Rehberden al":"Import from contacts","E-posta Adresi (isteğe bağlı)":"Email address (optional)","Telefon":"Phone","Kredi limiti (₺)":"Credit limit (₺)","Ödeme vadesi (gün)":"Payment due (days)","Müşteri cari kartını bloke et":"Block this customer account","Borç / İş ücreti ekle":"Add debt / job charge","Tahsilat ekle":"Add payment","Müşteri":"Customer","Seçin":"Select","Önce müşteri ekleyin":"Add a customer first","Toplam iş ücreti (KDV dahil)":"Total job charge (VAT included)","Alınan tutar":"Amount received","Malzeme maliyeti":"Material cost","Ödeme şekli":"Payment method","Nakit":"Cash","Havale":"Bank transfer","Kart":"Card","Yapılan iş":"Work performed","Gider ekle":"Add expense","Tutar (TL)":"Amount (TRY)","Yakıt":"Fuel","Yemek":"Meals","Hırdavat":"Hardware","Vergi":"Tax","Diğer":"Other","Açıklama":"Description","Tarih":"Date","Hızlı miktar artırma":"Quick amount controls","+1 Saat":"+1 Hour","+0,5 Saat":"+0.5 Hour",
    "Bu tarayıcı rehber seçimini desteklemiyor. Ad ve telefonu elle yazabilirsin.":"This browser does not support contact import. Enter the name and phone manually.","Rehber bilgileri forma aktarıldı.":"Contact details added to the form.","Kişi seçilemedi":"Could not select contact","Müşteri adı 1–160 karakter olmalıdır.":"Customer name must be 1–160 characters.","Geçerli bir e-posta adresi girin.":"Enter a valid email address.","Adres":"Address","Gizli puan (sadece sen görürsün)":"Private rating (only you can see this)","Not":"Note","Müşteri seçin":"Select a customer","Tutar pozitif olmalı; açıklama en fazla 500 karakter olabilir.":"Amount must be positive; description can be at most 500 characters.","Malzeme tutarı negatif olamaz":"Material cost cannot be negative","Tahsilat kaydedildi. Şifreli Banka defterine, kasayı açtığında otomatik eklenecek.":"Payment saved. It will be added to the encrypted bank ledger when you unlock the vault.","Ödenen tutar":"Amount paid","Yok":"None",
    "500 ₺ üzerindeki giderlerde fiş fotoğrafı zorunludur.":"Receipt photo required for expenses over 500 TRY.","Gider kaydı bu hesapta yönetici tarafından kapalı.":"Expense entry is disabled for this account by an administrator.","Geçerli bir tutar girin":"Enter a valid amount","500 ₺ üzerindeki giderler için fiş fotoğrafı ekleyin.":"Add a receipt photo for expenses over 500 TRY.",
  },
  de: { "Panel":"Übersicht","İşler":"Aufträge","Cari":"Kunden","Yevmiye":"Tagesbuch","Ekipman":"Ausrüstung","Döviz":"Wechselkurse","Banka":"Bank","Giderler":"Ausgaben","Raporlar":"Berichte","Ayarlar":"Einstellungen","Giriş yap":"Anmelden","Hesabına giriş yap":"Bei deinem Konto anmelden","Hesap oluştur":"Konto erstellen","Şifreni yenile":"Passwort zurücksetzen","E-postanı doğrula":"E-Mail bestätigen","İşlerine ve kayıtlarına kaldığın yerden devam et.":"Mach bei deinen Aufträgen und Einträgen weiter.","İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"Erstelle dein Geschäftskonto und verwalte alles zentral.","Şifre":"Passwort","E-posta":"E-Mail","E-posta adresi":"E-Mail-Adresse","Ad":"Vorname","Soyad":"Nachname","Beni hatırla":"Angemeldet bleiben","Bu bölüme erişiminiz kısıtlı":"Zugriff auf diesen Bereich eingeschränkt","Bu bölüm hesabınız için yönetici tarafından kapatılmış. Erişim gerekiyorsa lütfen yetkili ile iletişime geçin.":"Dieser Bereich wurde deaktiviert. Bitte wenden Sie sich bei Bedarf an die zuständige Person." },
  fr: { "Panel":"Tableau de bord","İşler":"Travaux","Cari":"Clients","Yevmiye":"Journal","Ekipman":"Équipement","Döviz":"Devises","Banka":"Banque","Giderler":"Dépenses","Raporlar":"Rapports","Ayarlar":"Paramètres","Giriş yap":"Se connecter","Hesabına giriş yap":"Connexion à votre compte","Hesap oluştur":"Créer un compte","Şifreni yenile":"Réinitialiser le mot de passe","E-postanı doğrula":"Vérifiez votre e-mail","İşlerine ve kayıtlarına kaldığın yerden devam et.":"Reprenez vos activités et vos dossiers.","İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"Créez votre compte professionnel et centralisez vos dossiers.","Şifre":"Mot de passe","E-posta":"E-mail","E-posta adresi":"Adresse e-mail","Ad":"Prénom","Soyad":"Nom","Beni hatırla":"Rester connecté","Bu bölüme erişiminiz kısıtlı":"Accès à cette section restreint","Bu bölüm hesabınız için yönetici tarafından kapatılmış. Erişim gerekiyorsa lütfen yetkili ile iletişime geçin.":"Cette section est désactivée. Veuillez contacter votre administrateur si nécessaire." },
  es: { "Panel":"Panel","İşler":"Trabajos","Cari":"Clientes","Yevmiye":"Diario","Ekipman":"Equipo","Döviz":"Divisas","Banka":"Banco","Giderler":"Gastos","Raporlar":"Informes","Ayarlar":"Ajustes","Giriş yap":"Iniciar sesión","Hesabına giriş yap":"Inicia sesión en tu cuenta","Hesap oluştur":"Crear cuenta","Şifreni yenile":"Restablecer contraseña","E-postanı doğrula":"Verifica tu correo","İşlerine ve kayıtlarına kaldığın yerden devam et.":"Continúa con tus trabajos y registros.","İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"Crea tu cuenta de empresa y guarda todo en un solo lugar.","Şifre":"Contraseña","E-posta":"Correo electrónico","E-posta adresi":"Correo electrónico","Ad":"Nombre","Soyad":"Apellido","Beni hatırla":"Recordarme","Bu bölüme erişiminiz kısıtlı":"Acceso a esta sección restringido","Bu bölüm hesabınız için yönetici tarafından kapatılmış. Erişim gerekiyorsa lütfen yetkili ile iletişime geçin.":"El administrador ha desactivado esta sección. Contacta con la persona responsable si necesitas acceso." },
  it: { "Panel":"Riepilogo","İşler":"Lavori","Cari":"Clienti","Yevmiye":"Registro giornaliero","Ekipman":"Attrezzatura","Döviz":"Valute","Banka":"Banca","Giderler":"Spese","Raporlar":"Rapporti","Ayarlar":"Impostazioni","Giriş yap":"Accedi","Hesabına giriş yap":"Accedi al tuo account","Hesap oluştur":"Crea account","Şifreni yenile":"Reimposta password","E-postanı doğrula":"Verifica la tua e-mail","İşlerine ve kayıtlarına kaldığın yerden devam et.":"Riprendi le tue attività e i tuoi registri.","İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"Crea il tuo account aziendale e tieni tutto in un unico posto.","Şifre":"Password","E-posta":"E-mail","E-posta adresi":"Indirizzo e-mail","Ad":"Nome","Soyad":"Cognome","Beni hatırla":"Ricordami","Bu bölüme erişiminiz kısıtlı":"Accesso a questa sezione limitato" },
  ar: { "Panel":"لوحة التحكم","İşler":"الأعمال","Cari":"العملاء","Yevmiye":"السجل اليومي","Ekipman":"المعدات","Döviz":"أسعار الصرف","Banka":"البنك","Giderler":"المصروفات","Raporlar":"التقارير","Ayarlar":"الإعدادات","Giriş yap":"تسجيل الدخول","Hesabına giriş yap":"سجّل الدخول إلى حسابك","Hesap oluştur":"إنشاء حساب","Şifreni yenile":"إعادة تعيين كلمة المرور","E-postanı doğrula":"تحقق من بريدك الإلكتروني","İşlerine ve kayıtlarına kaldığın yerden devam et.":"تابع أعمالك وسجلاتك من حيث توقفت.","İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"أنشئ حساب نشاطك التجاري واحتفظ بسجلاتك في مكان واحد.","Şifre":"كلمة المرور","E-posta":"البريد الإلكتروني","E-posta adresi":"عنوان البريد الإلكتروني","Ad":"الاسم الأول","Soyad":"اسم العائلة","Beni hatırla":"تذكرني","Bu bölüme erişiminiz kısıtlı":"الوصول إلى هذا القسم مقيّد" },
  ru: { "Panel":"Панель","İşler":"Работы","Cari":"Клиенты","Yevmiye":"Дневной журнал","Ekipman":"Оборудование","Döviz":"Курсы валют","Banka":"Банк","Giderler":"Расходы","Raporlar":"Отчёты","Ayarlar":"Настройки","Giriş yap":"Войти","Hesabına giriş yap":"Войти в аккаунт","Hesap oluştur":"Создать аккаунт","Şifreni yenile":"Сбросить пароль","E-postanı doğrula":"Подтвердите электронную почту","İşlerine ve kayıtlarına kaldığın yerden devam et.":"Продолжите работу с задачами и записями.","İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"Создайте рабочий аккаунт и храните записи в одном месте.","Şifre":"Пароль","E-posta":"Эл. почта","E-posta adresi":"Адрес эл. почты","Ad":"Имя","Soyad":"Фамилия","Beni hatırla":"Запомнить меня","Bu bölüme erişiminiz kısıtlı":"Доступ к разделу ограничен" },
  nl: { "Panel":"Dashboard","İşler":"Werkzaamheden","Cari":"Klanten","Yevmiye":"Dagboek","Ekipman":"Apparatuur","Döviz":"Wisselkoersen","Banka":"Bank","Giderler":"Uitgaven","Raporlar":"Rapporten","Ayarlar":"Instellingen","Giriş yap":"Inloggen","Hesabına giriş yap":"Inloggen op je account","Hesap oluştur":"Account maken","Şifreni yenile":"Wachtwoord herstellen","E-postanı doğrula":"Bevestig je e-mailadres","İşlerine ve kayıtlarına kaldığın yerden devam et.":"Ga verder met je werk en registraties.","İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"Maak je bedrijfsaccount en bewaar alles op één plek.","Şifre":"Wachtwoord","E-posta":"E-mail","E-posta adresi":"E-mailadres","Ad":"Voornaam","Soyad":"Achternaam","Beni hatırla":"Onthoud mij","Bu bölüme erişiminiz kısıtlı":"Toegang tot dit onderdeel beperkt" },
  pt: { "Panel":"Painel","İşler":"Serviços","Cari":"Clientes","Yevmiye":"Diário","Ekipman":"Equipamento","Döviz":"Câmbio","Banka":"Banco","Giderler":"Despesas","Raporlar":"Relatórios","Ayarlar":"Configurações","Giriş yap":"Entrar","Hesabına giriş yap":"Entrar na sua conta","Hesap oluştur":"Criar conta","Şifreni yenile":"Redefinir senha","E-postanı doğrula":"Verifique seu e-mail","İşlerine ve kayıtlarına kaldığın yerden devam et.":"Continue seus trabalhos e registros.","İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"Crie sua conta comercial e mantenha tudo em um só lugar.","Şifre":"Senha","E-posta":"E-mail","E-posta adresi":"Endereço de e-mail","Ad":"Nome","Soyad":"Sobrenome","Beni hatırla":"Lembrar-me","Bu bölüme erişiminiz kısıtlı":"Acesso a esta seção restrito" },
  zh: { "Panel":"仪表盘","İşler":"工作","Cari":"客户","Yevmiye":"每日记录","Ekipman":"设备","Döviz":"汇率","Banka":"银行","Giderler":"支出","Raporlar":"报表","Ayarlar":"设置","Giriş yap":"登录","Hesabına giriş yap":"登录你的账户","Hesap oluştur":"创建账户","Şifreni yenile":"重置密码","E-postanı doğrula":"验证电子邮件","İşlerine ve kayıtlarına kaldığın yerden devam et.":"继续处理工作和记录。","İşletme hesabını oluştur, kayıtlarını tek yerde tut.":"创建企业账户并集中管理记录。","Şifre":"密码","E-posta":"电子邮件","E-posta adresi":"电子邮件地址","Ad":"名字","Soyad":"姓氏","Beni hatırla":"记住我","Bu bölüme erişiminiz kısıtlı":"此部分访问受限" },
};

type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; t: (text: string) => string };
const LanguageContext = createContext<LanguageContextValue>({ language: "tr", setLanguage: () => {}, t: (text) => text });
function validLanguage(value: string | null): value is Language { return LANGUAGES.some(([code]) => code === value); }

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);
  const userChangedLanguage = useRef(false);
  useEffect(() => {
    let active = true;
    void Preferences.get({ key: STORAGE_KEY }).then(async ({ value }) => {
      if (!active || userChangedLanguage.current) return;
      const saved = (() => { try { return localStorage.getItem(STORAGE_KEY); } catch { return null; } })();
      // localStorage reflects the latest in-app selection; repair a stale native
      // preference instead of letting it switch the UI back on the next launch.
      if (validLanguage(saved)) {
        if (value !== saved) await Preferences.set({ key: STORAGE_KEY, value: saved });
        return;
      }
      if (validLanguage(value)) {
        setLanguageState(value);
        try { localStorage.setItem(STORAGE_KEY, value); } catch { /* Native preferences remain available. */ }
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  useEffect(() => {
    document.documentElement.lang = LANGUAGE_LOCALES[language];
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);
  const setLanguage = useCallback((next: Language) => {
    userChangedLanguage.current = true;
    setLanguageState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* Keep the in-memory selection. */ }
    void Preferences.set({ key: STORAGE_KEY, value: next }).catch(() => undefined);
  }, []);
  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage,
    t: (text) => language === "tr" ? text : messages[language]?.[text] ?? messages.en?.[text] ?? text,
  }), [language, setLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }

export function LanguageSelect({ className = "" }: { className?: string }) {
  const { language, setLanguage, t } = useLanguage();
  return <label className={`inline-flex items-center gap-2 text-xs ${className}`}>
    <span className="sr-only">{t("Uygulama dili")}</span>
    <select aria-label={t("Uygulama dili")} value={language} onChange={(event) => setLanguage(event.target.value as Language)} className="h-10 rounded-xl border border-border bg-background px-3 text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
    </select>
  </label>;
}
