# Google Play yayın kontrol listesi

versionCode: 15
versionName: 1.0.13

## Play Console veri beyanı için inceleme tablosu

| Veri türü | Toplanıyor mu | Paylaşılıyor mu | Zorunlu mu | Amaç | Şifreli aktarım | Silinebilir |
|---|---|---|---|---|---|---|
| E-posta / kullanıcı ID | Evet | Supabase hizmeti | Hesap için | Kimlik doğrulama | HTTPS | Hesap silme |
| İşletme kayıtları / IBAN | Evet / isteğe bağlı IBAN | Supabase hizmeti | Özelliğe bağlı | Kayıt ve eşitleme | HTTPS | Hesap ve kayıt silme |
| Fotoğraf / konum / ses | Kullanıcı seçerse | İlgili hizmet sağlayıcıya bağlı | Hayır | Saha kayıtları, sesli giriş | HTTPS | Kayıt veya hesap silme |
| Önceki satın alma kayıtları | Yeni satın alma yok | Eski kayıtları sunucuda doğrulayın | Uygulanmaz | Yasal saklama gerekebilir | HTTPS | Hesap silme kapsamını doğrulayın |
| Gemini mesajı ve sayısal özet | Açık onayla | Google Gemini | Hayır | Yanıt üretme | HTTPS | Sağlayıcı koşulları ayrıca kontrol edilmeli |
| Kullanım süresi | İsteğe bağlı | Yerel ve yönetici raporu akışı kontrol edilmeli | Hayır | Bölüm istatistiği | Sunucuya aktarım varsa HTTPS | Yerel tercih ile |

Hizmet sağlayıcı istisnalarını ve gerçek üretim aktarımını Play Console tanımlarına göre değerlendirin; bu tablo otomatik beyan değildir.

## Data Safety formu için doğrulanacak beyanlar

- **Hesap bilgileri:** e-posta ve kullanıcı kimliği; Supabase Auth ile hesap ve senkronizasyon için işlenir.
- **İşletme ve saha kayıtları:** müşteri, iş, tahsilat, gider, yevmiye, ekipman ve taksit kayıtları Supabase'de hesap erişimi ve senkronizasyon için saklanır; satırlar RLS ile korunur.
- **Kasa:** nakit kasa ve iç hesap hareketleri yalnızca cihazdaki IndexedDB'de şifreli tutulur; parola PBKDF2 ile anahtar türetir. Kasa için banka hesabı parolası, kart numarası veya SMS verisi istenmez.
- **İşletme profili:** kullanıcı makbuz bilgilerine isteğe bağlı bir IBAN girerse işletme profiliyle Supabase'e gider; Data Safety beyanında bunu hariç tutmayın.
- **Kullanıcı içeriği:** fiş/fatura görselleri seçilirse özel Supabase Storage alanına yüklenir. Yapay zekâ yanıt bildirimi gönderilirse seçilen yanıt alıntısı, kategori ve isteğe bağlı not Supabase'e kaydedilir.
- **Uygulama etkinliği:** yalnızca bölüm ziyareti ve süre ölçümü gibi kullanım ölçümleri yönetici raporu için kaydedilir; form içeriği ve kasa hareketleri bu analitiğe katılmaz.
- **Satın alma:** Yeni satın alma ve doğrulama kapalıdır. Eski kayıtların saklama durumunu doğrulayın.
- **Konum ve kamera/mikrofon:** isteğe bağlıdır ve kullanıcı eylemiyle açılır; ilgili saha kaydı, hava durumu veya ses notu özelliği için kullanılır.
- **Silme:** kullanıcı hesap ve ilişkili sunucu verilerini uygulamadaki Hesap silme ekranından silebilir. Kasa verisi cihazdan ayrıca silinir.
- Gönderimden önce Play Console beyanlarını gerçek dağıtım derlemesi, güncel gizlilik metni ve etkin üçüncü taraf servisleriyle karşılaştırın.

## Önerilen mağaza açıklaması

**Yevmiyelerim**, saha işlerini, müşteri kayıtlarını, tahsilatları ve giderleri tek yerde düzenlemeye yardımcı olur. İş ve taksit kayıtlarını izleyin, dönem raporlarını görüntüleyin ve nakit kasa ile iç hesaplarınızı cihazınızda yönetin. Kasa verileri cihazda şifreli saklanır. Uygulama bankacılık hizmeti veya finansal danışmanlık sunmaz. Hesap ve verilerinizi uygulama içinden silebilirsiniz.

## Yayın öncesi teknik kontroller

- [ ] `targetSdkVersion` Play Console'un yeni sürüm için istediği güncel API seviyesini karşılıyor.
- [ ] `versionCode` önceki Play sürümünden büyük; mevcut Gradle değeri `15` (`versionName` `1.0.13`).
- [ ] Manifest yalnızca kullanılan kamera, mikrofon, konum ve ağ izinlerini içeriyor; SMS, kişiler ve geniş depolama izinleri yok.
- [ ] Gizlilik politikası, hesap silme URL'si, mağaza görselleri ve üçüncü taraf lisansları gerçek sürümle uyumlu.
- [ ] Play Console Data Safety ve finansal özellik beyanları gönderimden önce doldurulup doğrulanıyor.
