# Google Play veri güvenliği beyan taslağı

Bu taslak kaynak koduna dayanır. Play Console'a göndermeden önce yayımlanan AAB, etkin sunucu ayarları ve sağlayıcı sözleşmeleriyle doğrulayın.

| Veri | Toplama ve amaç | Kontrol |
|---|---|---|
| Hesap bilgileri | E-posta, kullanıcı kimliği ve profil bilgileri Supabase Auth/veritabanına hesap ve eşitleme için gönderilir. | Hesap silme akışı mevcut. |
| Kullanıcı içeriği | İş, müşteri, tahsilat, gider, yevmiye ve isteğe bağlı işletme iletişim/IBAN bilgileri kayıt ve eşitleme için işlenir. | Kullanıcı girdiği verileri kontrol eder. |
| Fotoğraf ve ses | Kullanıcı seçerse görseller depolamaya yüklenir; sesli giriş cihaz/tarayıcı konuşma hizmetini kullanabilir. | Sağlayıcının aktarım ve saklama koşullarını doğrulayın. |
| Konum | Kullanıcı konum istediğinde saha ve hava özelliklerinde işlenir. | İsteğe bağlı; ilgili kayıt ve servis aktarımını doğrulayın. |
| Yapay zekâ | Açık onayla mesaj ve sınırlı sayısal özet Gemini'ye gönderilebilir. Yanıt alıntısı, gerekçe ve isteğe bağlı not Supabase'e kaydedilir. Yetkili yönetici bildirimleri moderasyon için görebilir. | Onay geri alınabilir; sağlayıcı saklama koşullarını doğrulayın. |
| Uygulama etkinliği | Bölüm ve oturum olayları kullanıcı kimliğiyle Supabase'e gönderilir. Bölüm süreleri yerelde tutulur. Yetkili yönetici kullanım özetlerine erişebilir. | Etkin ayarlarla doğrulayın. |
| Teknik bilgiler | Kimlik doğrulama, Cloudflare Turnstile ve hizmet günlükleri güvenlik/işletim amacıyla işlenebilir. | Supabase, Vercel, Cloudflare ve diğer sağlayıcı günlüklerini kontrol edin. |
| Ödeme | Yeni uygulama içi satın alma yok. Eski abonelik kayıtları sunucuda kalmış olabilir. | Eski kayıtların saklama/silme durumunu Play Console ve sunucuda doğrulayın. |

Aktarım HTTPS üzerinden yapılır. Veri paylaşımı beyanını hizmet sağlayıcı istisnaları ve etkin üçüncü taraf özelliklerle karşılaştırın. Yerel kasa verileri cihazda şifreli saklanır.

Hesap silme bağlantısı https://sahav2full.vercel.app/hesap-sil
Uygulamada hesap silme sayfası da bulunur. Cihazdaki yerel veriler ve yasal saklama istisnaları için gizlilik metnini kontrol edin.

Play Console'da veri silme URL'sini, veri türlerini, amaçları, isteğe bağlılığı ve yaş grubunu gerçek dağıtımla karşılaştırın. Bu belge konsola gönderilmiş bir beyan değildir.
