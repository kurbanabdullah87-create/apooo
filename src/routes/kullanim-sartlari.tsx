import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, FileCheck2 } from "lucide-react";
import { APP_NAME } from "@/config/app";

export const Route = createFileRoute("/kullanim-sartlari")({
  head: () => ({
    meta: [
      { title: `Kullanım Şartları — ${APP_NAME}` },
      { name: "description", content: `${APP_NAME} uygulamasına erişim ve kullanım koşulları.` },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 text-foreground sm:px-6 sm:py-14">
      <article className="mx-auto max-w-3xl">
        <nav aria-label="Ekmek kırıntısı" className="text-sm text-muted-foreground"><ol className="flex items-center gap-2"><li><Link to="/" className="hover:text-foreground">Ana sayfa</Link></li><li aria-hidden="true"><ChevronRight className="size-4" /></li><li aria-current="page" className="font-medium text-foreground">Kullanım şartları</li></ol></nav>
        <header className="mt-8 rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-9">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/15 text-primary"><FileCheck2 className="size-6" /></div>
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-primary">{APP_NAME} · Kullanım kuralları</p>
          <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">Kullanım Şartları</h1>
          <p className="mt-4 leading-7 text-muted-foreground">{APP_NAME} hesabı oluşturarak veya uygulamayı kullanarak aşağıdaki koşulları kabul etmiş olursunuz.</p>
          <p className="mt-3 text-xs text-muted-foreground">Son güncelleme: 1 Aralık 2026</p>
        </header>
        <div className="mt-6 rounded-2xl border bg-card p-5 text-sm leading-6 text-muted-foreground"><p className="font-semibold text-foreground">İşletmeci ve iletişim</p><p className="mt-2">Hizmet sağlayıcısı: <strong className="text-foreground">Abdullah Kurban</strong><br />Destek ve veri başvuruları: <a className="font-medium text-primary underline" href="mailto:abdullahkurban670@gmail.com">abdullahkurban670@gmail.com</a></p></div>
        <div className="mt-8 space-y-8 leading-7 text-muted-foreground">
          <section><h2 className="text-xl font-bold text-foreground">1. Hizmetin kapsamı</h2><p className="mt-3">{APP_NAME}; saha operasyonlarını, müşteri ve iş kayıtlarını, tahsilat/gider takibini ve uygulamaya girilen hareketlerin cihaz içi Kasa defterinde özetlenmesini sağlayan bir yazılımdır. Uygulama banka, ödeme kuruluşu veya finansal danışman değildir; kredi vermez, para transferi yapmaz ve banka hesabına bağlanmaz.</p><p className="mt-2">Hizmet 18 yaş ve üzeri kişiler içindir. 18 yaşından küçükler uygulamayı kullanamaz.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">2. Hesap güvenliği</h2><p className="mt-3">Hesap bilgilerinizi korumak, güçlü ve benzersiz parola kullanmak, oturumunuzu başkalarıyla paylaşmamak sizin sorumluluğunuzdadır. {APP_NAME} ekibi sizden banka parolanızı, kart PIN’inizi veya tek kullanımlık doğrulama kodunuzu istemez. Bu bilgileri hiçbir koşulda {APP_NAME} uygulamasına girmeyin.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">3. Kayıtların doğruluğu ve haklar</h2><p className="mt-3">Uygulamaya eklediğiniz bilgilerin doğru ve kullanım amacınıza uygun olmasından siz sorumlusunuz. Başka kişilere ait iletişim veya iş bilgilerini girerken bunları paylaşmaya yetkiniz olduğundan emin olun. Kasa yalnızca uygulamadaki kayıtları gösterir; dış banka hareketi doğrulamaz.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">4. Uygun kullanım</h2><p className="mt-3">Hizmeti hukuka aykırı amaçlarla kullanamaz, başka kullanıcıların hesabına veya kayıtlarına yetkisiz erişmeye çalışamaz, hizmetin güvenliğini ya da çalışmasını bozacak işlem yapamazsınız.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">5. Erişilebilirlik ve güncellemeler</h2><p className="mt-3">Hizmetin kesintisiz veya hatasız çalışacağı garanti edilmez. Bakım, güvenlik veya teknik gereklilikler nedeniyle özellikler değiştirilebilir. Önemli şart değişiklikleri güncel metinde yayımlanır.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">6. Ücretsiz ve Premium planlar</h2><p className="mt-3">Ücretsiz planın kapsamı uygulamada gösterilir. Premium özellikler ücretli abonelik olarak Google Play üzerinden sunulabilir. Satın alma ekranında gösterilen fiyat, para birimi, faturalandırma dönemi ve varsa deneme süresi satın alma öncesinde geçerlidir. Abonelik, Google Play hesabından dönem bitmeden iptal edilmediği sürece ilgili mağaza koşullarına göre yenilenebilir. Uygulamayı kaldırmak veya {APP_NAME} hesabını silmek mağaza aboneliğini kendiliğinden iptal etmeyebilir; aboneliği Google Play içindeki “Ödemeler ve abonelikler” bölümünden ayrıca yönetin. Erişim ve yenileme ayrıntıları Google Play satın alma ekranında gösterilir.</p><p className="mt-3">İade talepleri Google Play’in geçerli iade süreci üzerinden değerlendirilir. Satın alma ve faturalandırma kayıtları için Google Play desteğine, uygulama erişimiyle ilgili sorunlar için yukarıdaki işletmeci iletişim adresine başvurun. Uygulama içi satın alım yapılmadan önce Google Play tarafından gösterilen son koşullar esas alınır.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">7. Yapay zekâ ve otomatik özetler</h2><p className="mt-3">Yapay Zekâ Merkezi’ndeki yanıtlar kayıtlı bilgilere dayalı yardımcı özetlerdir; muhasebe, vergi, hukuk, yatırım veya profesyonel finans tavsiyesi değildir ve doğruluğu garanti edilmez. Kayıt oluşturan taslakları kullanıcı inceleyip onaylamadan kaydedilmez. Google Gemini kullanımı ayrı olarak açılır ve onay verildiğinde ilgili mesaj harici sağlayıcıya gönderilir. Önemli kararlar için verileri ve kaynak belgeleri kendiniz doğrulayın.</p></section>
          <section><h2 className="text-xl font-bold text-foreground">8. Hesap kapatma ve gizlilik</h2><p className="mt-3">Hesap ve ilişkili uygulama kayıtlarının silinmesi için <Link to="/hesap-sil" className="text-primary hover:underline">Hesap silme</Link> akışını kullanın. Hesabı silmek Google Play aboneliğini iptal etmez. Kişisel veri başvuruları için <Link to="/gizlilik" className="text-primary hover:underline">Gizlilik Politikası</Link> sayfasındaki işletmeci iletişim adresine yazın.</p></section>
        </div>
        <footer className="mt-10 flex flex-wrap gap-4 border-t pt-6 text-sm"><Link to="/sss" className="text-muted-foreground hover:text-foreground">Sık sorulanlar</Link><Link to="/gizlilik" className="text-primary hover:underline">Gizlilik ve KVKK metni</Link><Link to="/auth" className="text-muted-foreground hover:text-foreground"><ArrowLeft className="mr-1 inline size-3.5"/>Giriş sayfası</Link></footer>
      </article>
    </main>
  );
}
