# Yevmiyelerim: banka güvenliği, donma ve etkileşim yenileme görevi

## Rol ve çalışma kuralları

Kıdemli Android, React/TypeScript, Supabase, UI/UX ve Google Play uyumluluk mühendisi olarak çalış. Önce mevcut uygulamayı ve ilgili ekranları incele; çalışan akışları, kullanıcı verilerini, oturumları, çevrimdışı kuyruğu, RLS'yi, Turnstile'ı ve yerel kasa şifrelemesini koru. Kök neden kanıtlanmadan varsayım üzerinden büyük refaktör yapma. İlgisiz klasörleri, bağımlılık/build çıktısı klasörlerini ve kilit dosyalarını tarama. Türkçe iletişim kur; önce kodu ve testleri bitir, sonra kısa sonuç ver. Vercel'e veya GitHub'a dağıtım yapma; istenen çıktı yerelde derlenmiş Android APK olsun.

## Öncelik 1 — `+ Müşteri` donmasını kökünden çöz

1. Cari ekranına girme, `+ Müşteri`ye dokunma, formu aç/kapatma, müşteri kaydetme ve cari karta girme akışlarını ayrı ayrı incele. React render döngüsü, effect bağımlılıkları, tekrarlı sorgular, senkron WebAudio/haptics, uzun liste hesapları, Drawer/keyboard davranışı ve Supabase beklemelerini profiler/log ile ayırt et.
2. Dokunma işleyicisi önce UI aksiyonunu tamamlasın. Ses/titreşim opsiyonel ve hataya dayanıklı olsun; hiçbir animasyon, AudioContext, yerel köprü veya izin hatası tıklamayı bloke etmesin. Haptics kapatılınca ses/titreşim çalışmasın; erişilebilirlik ve sessiz mod tercihlerini gözet.
3. Cari özetinde gerçekten gereken alanları ve sorguları kullan. Liste büyüdüğünde 50'li sayfalama ve “daha fazla” davranışı ekle; hesap bakiyesi/özetleri kısmi sayfadan yanlış hesaplanmasın. Ağdan yanıt gelene kadar varsa cihaz önbelleği gösterilsin. Kaydetme başarısı/hatası açıkça bildirilsin ve çift dokunuşla mükerrer müşteri oluşmasın.
4. Android düşük/orta seviye cihaz ve yavaş ağda modalın açılması, klavye, kaydetme ve ekran geçişi için profil ölçümü yap; ana iş parçacığını bloklayan hesapları sınırlı parçalara ayır. Donma tekrar ederse stack trace ve gerçek çağrı zincirini düzelt.

## Öncelik 2 — Banka bölümünü güvenli ve faydalı tut

1. Gmail/posta kutusu, SMS kutusu, bankaya giriş, banka şifresi/PIN'i, kart bilgisi veya internet bankacılığı erişimi ekleme. Banka bağlantısı veya para transferi varmış gibi gösterme. Android manifestinde SMS/arama günlüğü izinleri bulunmamalı. SMS özelliği kalacaksa yalnızca kullanıcının kendisinin yapıştırdığı metni cihazda işle; izin isteme, mesaj geçmişini okuma, saklama veya sunucuya yollama.
2. İşlevi, cihazda saklanan aylık harcama sınırı ve gerçekleşen gider karşılaştırmasıyla destekle. Hesap/ay kapsamı doğru olsun; tüm zamanlar görünümünde bütçe girişi devre dışı kalsın. Sınır aşımını yargılayıcı olmayan uyarı ve anlaşılır ilerleme çubuğuyla göster. Bu özellik banka hesabına bağlanmasın.
3. Banka hareketi, ekstre, SMS metni, dekont, IBAN, karşı taraf, açıklama ve konum gibi kişisel/finansal verileri hassas kabul et. Gerekli olmayan alanları toplama; yerel kasayı şifreli tut; açık rıza/bilgilendirme, dışa aktarma ve silme akışlarını doğrula. Ekstre içe aktarmada dosya türü/boyutu, satır sayısı, formül enjeksiyonu ve mükerrer kayıtları kontrol et. Üretilen raporun resmî banka dekontu olmadığını belirt.
4. Banka sekmesi, ürün veya ödeme hizmeti sunmuyorsa para transferi/ödeme kuruluşu görünümü vermesin. Google Play Console finansal özellik beyanı, gizlilik politikası ve Data safety alanlarının geliştirici tarafından doğru doldurulması gerektiğini teslim notlarında belirt. Hiçbir kod değişikliği Play Store kabulünü veya hesap güvenliğini garanti etmez.

## Instagram örneklerini tek tek değerlendir ve uygulamaya uygun olanı uyarla

Kaynak bağlantılarını aç; videoda/görselde görülen davranışı mevcut projede ara. Halihazırda varsa yeniden üretme; eksikse finans uygulamasına uygun, tutarlı ve erişilebilir uyarlamasını yap. Uygun olmayan e-ticaret/oyun etkileşimini zorla ekleme; hangi nedenle atlandığını raporla.

1. [Dgf5-HLNLme — sekiz toggle etkileşimi](https://www.instagram.com/p/Dgf5-HLNLme/?hl=tr): elastik anahtar, tema gündüz/gece, görünüm seçimi, kilit aç/kapa, ses ve güç kadranı örneklerini incele. Ayarlardaki tema, ses/titreşim ve görünüm kontrollerinde sade, düşük hareket tercihine uyan mikro animasyon uygula.
2. [DgpXRRpTq_v — müzik kenar paneli](https://www.instagram.com/p/DgpXRRpTq_v/?hl=tr): genişleyebilir menü, çalma listesi, favori ve koyu cam panel davranışını incele. Uygulamadaki müzik bölümü varsa mevcut servis sınırlarını koruyarak sadeleştir; Spotify/YouTube Music API veya lisanslı içeriği taklit etme, gizli anahtar istemciye koyma.
3. [DgkA7uByChu — desen kilidi](https://www.instagram.com/p/DgkA7uByChu/?hl=tr): yanlış/başarılı geri bildirim animasyonunu incele. Finansal kasanın mevcut PIN/biometri güvenliğini zayıflatan, kolay tahmin edilir bir desen kilidini ekleme; uygun yerel doğrulama mevcutsa yalnızca güvenli ve kilitlenebilir etkileşim olarak uyarla.
4. [Dgj2ow3AUqx — dört kutulu doğrulama kodu](https://www.instagram.com/p/Dgj2ow3AUqx/?hl=tr): OTP girişinde klavye, otomatik ilerleme, yapıştırma, ekran okuyucu ve hatalı kod geri bildirimini incele. Gerçek sunucu doğrulaması olmayan sahte doğrulama ekleme.
5. [Dgpl_bYqrQN — sepete ekleme animasyonu](https://www.instagram.com/p/Dgpl_bYqrQN/?hl=tr): miktar, hareketli rozet ve geri bildirim örneğini incele. Uygulamada gerçek çoklu seçim/toplu kayıt akışı yoksa sepet kavramı ekleme; varsa erişilebilir, azaltılmış animasyonlu onay ver.
6. [DgsD9YGiNGO — silme ve geri al](https://www.instagram.com/p/DgsD9YGiNGO/?hl=tr): dosyanın çöp kutusuna alınması ve Undo davranışını incele. Müşteri, cari hareket ve gider silmelerinde var olan geri alınabilir silmeyi doğrula; kalıcı silme öncesi açıklayıcı onay iste.
7. [Dgj0ZD8tVR9 — bordo analitik dashboard](https://www.instagram.com/p/Dgj0ZD8tVR9/?hl=tr): gelir, kullanıcı/iş sayısı, eğilim grafiği, kategori dağılımı ve hızlı eylemleri incele. Mevcut panel/banka grafiklerine gerçek veriyi bağla; boş, yükleniyor ve hata durumlarını tasarla; örnek veriyi gerçek gibi gösterme.
8. [Dgkm0KRiknK — production-ready kontrol](https://www.instagram.com/p/Dgkm0KRiknK/?hl=tr): kesintili ağ, 503, botlar, log/izleme, kuyruk, veritabanı ve geri dönüş senaryolarını checklist'e dönüştür. Sırlar istemciye çıkmasın; çevrimdışı kuyruk tekrar deneyince mükerrer kayıt üretmesin; yetkisiz istek RLS/Edge Function'da reddedilsin; ağ hatası kullanıcıya kurtarma seçeneği sunsun.

## Kabul ölçütleri ve teslim

- Her kaynak için “mevcut / uyarlandı / kapsam dışı ve nedeni” tablosu oluştur; her özelliğin kod dosyası ve manuel doğrulama adımı olsun.
- `+ Müşteri` açma, klavye kullanma, validasyon, çevrimdışı kaydetme, tekrar bağlanma, tekrar tıklama, geri al, cari arama ve 50'li sayfalama senaryolarını Android'de tek tek doğrula. Test cihazı yoksa bunu açıkça yaz; derleme sonucunu cihaz testi diye sunma.
- TypeScript/build, Capacitor Android senkronizasyonu ve release APK derlemesini çalıştır. APK imzalı değilse veya keystore yoksa açıkça belirt; debug APK'yı Play Store'a hazır diye etiketleme.
- APK'yı `Downloads` içine anlaşılır adla kopyala ve yerel dosya bağlantısını ver. Google Play onayını/ban yememeyi kesin vaat etme; Play Console'da geliştiricinin tamamlaması gereken finansal beyan, Data safety, gizlilik, hesap/veri silme ve mağaza incelemesi adımlarını kısa listele.

## Bu depo için gerçekleşen uyarlamalar

| Gönderi | Uygulamadaki uyarlama |
| --- | --- |
| Toggle etkileşimleri | Ayarlar'da animasyonlu ses/titreşim anahtarı ve anlık tema seçimi; tercihi kapatınca ses ile titreşim birlikte kapanır. |
| Müzik kenar paneli | `/muzik` rotasında yerel dosya seçimi, çalma listesi, favori filtresi, oynatma/ilerletme ve cam görünümlü yan panel; ses dosyaları sunucuya yüklenmez. Spotify/YouTube Music sağlayıcı API bağlantısı eklenmemiştir. |
| Desen kilidi | Yeni ve daha zayıf bir desen parolası eklenmedi; mevcut hız sınırlı PIN doğrulaması ve biyometri korunur, giriş noktaları dokunmaya uygun sayısal tuş takımına dönüştürüldü. |
| Dört kutulu doğrulama görünümü | Cihaz PIN'i dört görsel hane ile gösterilir; bu e-posta/telefon OTP'si değildir ve sahte sunucu doğrulaması sunmaz. |
| Sepete ekleme | Alım & Stok listesindeki malzeme kayıtları miktar alır; bekleyen toplam ve stok adıyla eşleşenler için yaklaşık maliyet gösterilir. |
| Silme ve geri alma | Mevcut 5 saniyelik geri alınabilir silme ve swipe etkileşimi korunur. |
| Analitik panel | Gerçek veriyle çalışan grafikler korunur; bordo renk teması eklenerek panel grafikleri de o tema rengine bağlanır. |
| Üretim hazırlığı | Ayarlar kontrol listesine Google Play finansal özellik beyanı/Data safety doğrulaması eklendi. |
