# Yevmiyelerim geliştirme dalı
1. Ortak tasarım → src/styles.css ve src/components/ui → ortak kontrol/kart/pencere değişkenleri eklendi.
2. Kabuk → src/components/app/AppShell.tsx ve src/components/app/QuickAdd.tsx → mevcut mobil/masaüstü kabuk korundu, hızlı ekle kapanışı düzeltildi.
3. Panel, işler, cari, yevmiye, teklif → src/routes/_authenticated → 320 px panel para düğmesi düzeltildi; rota taşma kontrolü geçti; diğer ekranların ayrıntılı kullanılabilirlik denetimi kaldı.
4. Özellikler → src/lib/bulk-payroll.ts → mevcut toplu yevmiye eşlemesi hızlandırıldı; diğer özelliklerin uçtan uca doğrulaması kaldı.
5. Raporlar → src/lib/report-template.ts, src/lib/report-xlsx.ts → karışık para birimi toplamları engellendi; diğer tüm PDF/Excel çıktılarının görsel denetimi kaldı.
6. Hız → src/lib/bulk-payroll.ts, src/router.tsx, vite.config.ts → 60 kişi × 31 gün, 8000 satır, 5 tekrar: 851 ms → 10 ms; rota ön yükleme ve kod bölme zaten açık. Diğer rota süreleri ölçülmedi.
7. Güvenlik → vercel.json, src/integrations/supabase, android/app/src/main → kullanılmayan web ödeme izni kapandı, npm audit 0; iki ayrı test hesabıyla canlı RLS doğrulaması kaldı.
8. Kontrol → e2e/responsive-routes.spec.ts → Chromium/WebKit 320/390/430/1440 px, panel/işler/cari/yevmiye/teklif yatay taşma kontrolü geçti; önce/sonra panel görselleri TEMP altında.
Son kontrol: son değişikliklerden sonra tsc geçti; önceki lint, 248 test, build ve preflight geçti. Build sırasında veritabanı URL ortamdan kaldırıldı.
Canlı yayın yapılmadı; ana çalışma ağacına dokunulmadı.
Mobil form: 320×400 gider penceresinde Kaydet erişimi hedefli Playwright testiyle doğrulandı.
Excel: karışık para birimlerinde Özet/Detay SUM formülü yazılmadığı hedefli testle doğrulandı.
Rapor güvenliği: para birimi eksik tutarların toplamı da bastırıldı; ilgili 5 test geçti.
Güvenlik denetimi: tam npm audit 0 açık; SW yalnız sürümlü statik varlıkları ve offline sayfasını önbellekliyor; canlı RLS testi bekliyor.
Canlı RLS: kullanıcı iki test hesabıyla doğrulamayı şimdilik erteledi; sonuç doğrulanmadı.
Ek ekranlar: banka, randevu, ayarlar, rapor ve stok 320 px yatay taşma testi geçti; düğme erişimi ayrıca doğrulanmadı.
Yeni iş: 320×400 pencerede Kaydet erişimi hedefli Playwright testiyle doğrulandı.
Yazı tipi: son CSS kuralının IBM Plex Sans'ı ezmesi düzeltildi; hesaplanan font hedefli tarayıcı testinde doğrulandı.
Gider formu: tutar, tarih ve açıklama etiketleri alanlara bağlandı; mobil form testi geçti.
Dar yükseklik: yeni iş Kaydet düğmesi 320×320 görünümde erişilebilir; gerçek iOS klavyesi test edilmedi.
Tahsilat formu: müşteri, tutar, tarih, maliyet ve açıklama alanları adlandırıldı; mobil hedefli test geçti.
PDF tablo: tam sayı adetleri para gibi iki ondalıkla yazma hatası düzeltildi; hedefli test geçti.
PDF çok satır: 200 uzun Türkçe satırda sayfa bölme ve başlık tekrarı test edildi; görsel inceleme ayrıca kaldı.
Gider formu: alan kimlikleri form örneğine özgü yapıldı; hedefli mobil test geçti.
Tahsilat: KDV ve ödeme şekli seçimlerinin erişilebilir durumları eklendi; hedefli test geçti.
Son kontrol: tsc, lint, 252 test, build ve preflight geçti. Build sırasında veritabanı geçişi kapalıydı.
Chromium ve WebKit rota kontrolü 320/390/430/1440 px geçti; panel görüntüleri TEMP altında.
Teklif PDF: birim fiyat ve satır toplamı ayrıldı; offers testi geçti.
Teklif PDF: birim fiyat ile satır toplamı ayrıldı; teklif hesap testi geçti.
