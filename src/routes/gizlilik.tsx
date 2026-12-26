import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, LockKeyhole, ShieldCheck } from "lucide-react";
import { APP_NAME, SUPPORT_EMAIL } from "@/config/app";

export const Route = createFileRoute("/gizlilik")({
  head: () => ({
    meta: [
      { title: `Gizlilik ve KVKK Aydınlatma Metni — ${APP_NAME}` },
      { name: "description", content: `${APP_NAME} uygulamasında kişisel verilerin işlenmesi ve korunmasına ilişkin açıklamalar.` },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 text-foreground sm:px-6 sm:py-14">
      <article className="mx-auto max-w-3xl">
        <nav aria-label="Ekmek kırıntısı" className="text-sm text-muted-foreground"><ol className="flex items-center gap-2"><li><Link to="/" className="hover:text-foreground">Ana sayfa</Link></li><li aria-hidden="true"><ChevronRight className="size-4" /></li><li aria-current="page" className="font-medium text-foreground">Gizlilik ve KVKK</li></ol></nav>
        <header className="mt-8 rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-9">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/15 text-primary"><ShieldCheck className="size-6" /></div>
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-primary">{APP_NAME} · Şeffaflık ve güven</p>
          <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Gizlilik ve KVKK Aydınlatma Metni</h1>
          <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">Bu metin {APP_NAME} uygulamasında hangi bilgilerin işlendiğini, ne amaçla kullanıldığını ve verileriniz üzerindeki haklarınızı açıklar.</p>
          <p className="mt-3 text-xs text-muted-foreground">Son güncelleme: 16 Aralık 2026</p>
        </header>

        <div className="mt-6 rounded-2xl border bg-card p-5 text-sm leading-6">
          <p className="font-semibold text-foreground">Veri sorumlusu ve iletişim</p>
          <p className="mt-2 text-muted-foreground">Veri sorumlusu: <strong className="text-foreground">Abdullah Kurban</strong><br />Gizlilik ve veri başvuruları: <a className="font-medium text-primary underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
        </div>

        <div className="mt-6 flex gap-3 rounded-2xl border bg-card p-5 text-sm leading-6 text-muted-foreground">
          <LockKeyhole className="mt-0.5 size-5 shrink-0 text-primary" />
          <p>Kasa, uygulamadaki finans kayıtlarını cihazınızda gösterir. Banka hesabına bağlanmaz; banka bilgisi istemez, SMS okumaz ve hesap dökümü dosyası yüklemez.</p>
        </div>

        <div className="mt-8 space-y-8 leading-7 text-muted-foreground">
          <section><h2 className="text-xl font-bold text-foreground">Kapsam ve veri kontrolü</h2><p className="mt-3">Yevmiyelerim yetişkinler için tasarlanmış bir iş aracıdır. İsteğe bağlı işletme IBAN bilgileri, seçilen görseller ve konum kayıtları ilgili özellik sağlanırken işlenir. Kullanım ölçümleri bölüm ve süre bilgileriyle sınırlıdır. Hesabınızı <Link to="/hesap-sil" className="text-primary underline">hesap silme sayfasından</Link> silebilir veya kayıtlı e-postanızla talepte bulunabilirsiniz.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">1. İşlenen bilgiler</h2><ul className="mt-3 list-disc space-y-2 pl-6"><li>Hesap ve oturum bilgileri: e-posta, ad-soyad ve oturumun güvenli yürütülmesi için gereken teknik kayıtlar.</li><li>Uygulama kayıtları: işletme profili, müşteri/cari ve iş kayıtları; kullanıcıların girdiği iletişim bilgileri ve notlar; tahsilat, gelir, gider, yevmiye ve randevu bilgileri.</li><li>Destek veya kullanıcı tarafından gönderilen mesajlardaki bilgiler.</li><li>Google veya Apple ile giriş özelliği etkinleştirilirse, ilgili sağlayıcının paylaştığı temel hesap bilgileri. Sağlayıcı parolanız {APP_NAME} uygulamasına verilmez.</li></ul><p className="mt-3"><strong className="text-foreground">Kasa:</strong> Yalnızca uygulama içi kayıtların cihazdaki kopyasını gösterir. Dış banka hesabı verisi alınmaz.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">Kamera, mikrofon ve konum izinleri</h2><ul className="mt-3 list-disc space-y-2 pl-6"><li>Kamera, yalnızca kullanıcı QR/barkod taramasını başlattığında açılır; tarama görüntüsü uygulama tarafından kaydedilmez.</li><li>Mikrofon, sesli komut veya not başlatıldığında kullanılır. Tarayıcı/cihazın konuşma tanıma sağlayıcısı sesi metne dönüştürebilir; uygulama arka planda dinleme yapmaz. Metin, kullanıcı ilgili kaydı kaydettiğinde uygulama kaydının parçası olur.</li><li>Konum, yalnızca kullanıcı konum düğmesine bastığında alınır ve seçili müşteri/iş kaydına eklenir. Arka plan konumu izlenmez.</li><li>Fiş veya iş fotoğrafı yalnızca kullanıcı dosya seçip kayıtla birlikte yüklediğinde saklanır; saklama ve silme hesabın kayıt yönetimine tabidir.</li></ul></section>
          <section><h2 className="text-xl font-bold text-foreground">Altyapı sağlayıcıları</h2><p className="mt-3">Hizmet Vercel üzerinde barındırılır; oturum ve çevrim içi kayıtlar Supabase altyapısını kullanır. Kullanıcı Gemini modunu ayrıca açıp onayladığında ilgili mesaj ve sınırlı sayısal özet Google Gemini API’ye gönderilir. Giriş doğrulaması için Cloudflare Turnstile kullanılır. Hava durumu için koordinatlar Open-Meteo'ya, döviz kuru sorguları Frankfurter'a gönderilebilir. Bu sağlayıcılar hizmetin çalışması için gerekli teknik verileri kendi hizmet koşulları kapsamında işleyebilir; kayıt saklama süreleri hizmet yapılandırmasına ve yasal yükümlülüklere bağlıdır. Uygulama içinde üçüncü taraf reklam/analitik SDK’sı kullanılmaz; kullanım istatistikleri cihazda yerel olarak hesaplanır.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">Aktarım ve yerel şifreleme</h2><p className="mt-3">Canlı hizmete giden bağlantılar HTTPS üzerinden kurulur. Kasa cihazda AES-GCM ile şifrelenir; isteğe bağlı kasa parolası sunucuya gönderilmez. Diğer çevrim içi kayıtlar seçili altyapı sağlayıcılarının depolama ve güvenlik kontrollerine tabidir.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">2. Amaçlar ve hukuki sebepler</h2><p className="mt-3">Bilgiler; hesabı açıp yönetmek, uygulama özelliklerini sunmak, kayıtları kullanıcıya göstermek ve raporlamak, güvenliği sağlamak, destek vermek ve yasal yükümlülükleri yerine getirmek için işlenebilir. KVKK kapsamındaki işleme şartı her işlem için veri sorumlusu tarafından somut kullanım ve hukuki ilişkiye göre belirlenmelidir; bu sayfa tek başına hukuki uygunluk garantisi vermez.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">3. Saklama ve erişim</h2><p className="mt-3">Kayıtlar hizmetin sunulması için gerekli olduğu süre boyunca ve uygulanabilir saklama yükümlülükleri kapsamında tutulabilir. Kayıtları yalnızca yetkili kullanıcıların erişebilmesi için uygulama ve veritabanı erişim kontrolleri kullanılır. İnternet hizmetlerinde mutlak güvenlik garantisi verilemez; parolanızı kimseyle paylaşmayın ve hesabınızı ortak cihazlarda açık bırakmayın.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">4. Hizmet sağlayıcılar ve yurt dışı işleme</h2><p className="mt-3">Uygulama, oturum ve çevrim içi kayıt eşitlemesi için Supabase altyapısını kullanır; Android arayüzü uygulama paketinden açılır. Supabase proje bölgesi ve bağlı hizmetler nedeniyle veriler Türkiye dışında işlenebilir veya saklanabilir. Yapay Zeka Merkezi’nde kullanıcı Google Gemini modunu ayrıca açıp açık onay verirse, yazdığı mesaj ve yalnızca müşteri adı/iletişim bilgisi içermeyen sayısal özetler yanıt üretmek amacıyla Google Gemini API’ye aktarılır. Google bu verileri kendi API hizmet şartları ve veri işleme koşullarına göre işler; Gemini modu varsayılan olarak kapalıdır. Kullanıcı onayı olmadan bu aktarım yapılmaz. Veri sorumlusu, yurt dışı aktarımı için gerekli hukuki dayanakları, sözleşmeleri, Play Console Veri Güvenliği beyanını ve bildirimleri ayrıca sağlamalıdır. Bu metin tek başına hukuki uygunluk veya yurt dışı aktarım şartlarını yerine getirmez.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">5. Paylaşım</h2><p className="mt-3">Veriler, hizmeti çalıştırmak için gerekli altyapı sağlayıcılarına ve kanunen yetkili kamu kurumlarına, gerekli olduğu ölçüde aktarılabilir. Veriler reklam amacıyla satılmaz. Uygulamaya ekip üyeleri eklendiğinde, ekip içi görünürlük rol ve uygulama yetkilerine bağlı olabilir; kullanıcılar yalnızca yetkili oldukları kayıtları görüntülemelidir. Yetkili yöneticiler destek, güvenlik ve moderasyon amacıyla hesap erişim bilgilerine, kullanım özetlerine ve gönderilen yapay zekâ bildirimlerine erişebilir.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">6. Haklarınız ve başvuru</h2><p className="mt-3">KVKK’nın 11. maddesi kapsamındaki haklarınız için veri sorumlusuna başvurabilirsiniz. Başvuru kanalı yukarıdaki iletişim e-postasıdır; Başvuruda talebinizi ve kimliğinizi doğrulamak için gereken asgari bilgileri belirtin; parola veya doğrulama kodu göndermeyin.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">7. Metin değişiklikleri</h2><p className="mt-3">Uygulama özellikleri, hizmet sağlayıcıları veya mevzuat değişirse bu metin güncellenebilir. Güncel sürüm bu adreste yayımlanır.</p></section>
        </div>
        <section lang="en" className="mt-8 space-y-3 rounded-2xl border bg-card p-5 text-sm leading-6">
          <h2 className="text-xl font-semibold">Privacy Policy — English</h2>
          <p>{APP_NAME} processes account, business, customer, job and financial records to provide access, synchronization and reporting. Photos, microphone and location are used when you initiate the relevant feature. Device speech recognition may process audio.</p>
          <p>Supabase provides authentication, database and storage services, Vercel hosts the web service, and Cloudflare provides sign-in verification. Weather requests may send coordinates to Open-Meteo. Exchange rates use Frankfurter. Cloud assistance sends your message and limited numerical summaries to Google Gemini only after you enable it and consent.</p>
          <p>Authorized administrators may access account access information, usage summaries and submitted AI reports for support, security and moderation. Request access, correction or deletion at <a href={`mailto:${SUPPORT_EMAIL}`} className="text-primary underline">{SUPPORT_EMAIL}</a>, or use the <Link to="/hesap-sil" className="text-primary underline">account deletion page</Link>. Some shared or legally required records may be retained.</p>
        </section>
        <footer className="mt-10 flex flex-wrap gap-4 border-t pt-6 text-sm"><Link to="/sss" className="text-muted-foreground hover:text-foreground">Sık sorulanlar</Link><Link to="/kullanim-sartlari" className="text-primary hover:underline">Kullanım şartları</Link><Link to="/auth" className="text-muted-foreground hover:text-foreground"><ArrowLeft className="mr-1 inline size-3.5"/>Giriş sayfası</Link></footer>
      </article>
    </main>
  );
}
