# Google Play Veri Güvenliği taslağı

| Veri | Toplanır mı? | Paylaşılır mı? | Zorunlu mu? | Amaç / saklama |
|---|---|---|---|---|
| E-posta ve oturum kimliği | Evet | Kimlik doğrulama sağlayıcısına | Hesap için | Hesap açık kaldığı sürece; silme isteğinde kaldırılır |
| İşletme, cari ve finans kayıtları | Kullanıcı girerse | Gemini'ye yalnız ayrıca onaylanmış anonim sayısal özet | Özellik kullanımına bağlı | Hesap çalışması ve raporlama; silme isteğiyle kaldırılır |
| Konum | Kullanıcı isterse | Hayır | Hayır | Seçili kayda eklenir; arka plan konumu yok |
| Fotoğraf/dosya | Kullanıcı eklerse | Uygulama depolama sağlayıcısına | Hayır | İş kaydı eki; hesap silme akışında kullanıcı klasörleri silinir |
| Ses | Mikrofonlu komutta geçici | Tarayıcı konuşma tanıma sağlayıcısına göre işlenebilir | Hayır | Kalıcı ses kaydı saklanmaz |
| Kasa | Cihazda şifreli kopya | Hayır | Hayır | AES-GCM ve isteğe bağlı parola; cihaz verisi kullanıcı tarafından kaldırılır |
| Abonelik | Satın alınırsa | Google Play | Hayır | Mağaza satın alma ve yetki doğrulaması |

Aktarım HTTPS üzerinden yapılır. Sunucu hesabı ve çevrim içi kayıtlar Supabase'de; web arayüzü Vercel'de çalışır. Google Gemini yalnız kullanıcı onayı ve açık mod tercihiyle çağrılır.
