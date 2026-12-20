# Mevcut özellikler ve yeni kapsam

Bu envanter, kullanıcı tarafından sağlanan görev metni ve mevcut route dosya adlarına göre hazırlandı. Özellik adı metinde “var olan” olarak belirtilmiş olsa da canlı uçtan uca davranışı bu envanter tek başına doğrulamaz.

## Mevcut rotalar

`panel`, `isler`, `yevmiye`, `puantaj`, `cari`, `borc`, `kasa`, `banka`, `giderler`, `ekipman`, `randevu`, `hava`, `doviz`, `hesaplayici`, `rapor`, `yapay-zeka`, `alim`, `premium`, `ayarlar`, `teklif`, `stok`, `garanti`, `saglik`, `tekrarlayan`.

## Dosyalarda bulunan ana başlıklar

- Alım Defteri — `alim.tsx`
- Kasa & Para Akışı — `banka.tsx` (kilitli kasa ekranındaki başlık “Kasa kilitli”)
- Borç & Alacak — `borc.tsx`
- Cari hesaplar — `cari.index.tsx`; Yeni müşteri — `cari.yeni.tsx`
- Döviz ve altın — `doviz.tsx`
- Ekipman — `ekipman.tsx`
- Giderler — `giderler.tsx`
- İş Maliyet Hesaplayıcısı — `hesaplayici.tsx`
- İşler — `isler.tsx`
- Puantaj ve çalışma saatleri — `puantaj.tsx`
- Randevu takvimi — `randevu.tsx`
- Yevmiye ve bordro — `yevmiye.tsx`
- Teklif ve Proforma — `teklif.tsx`
- Malzeme ve Stok — `stok.tsx`
- Garanti ve Servis — `garanti.tsx`
- Finansal Sağlık — `saglik.tsx`
- Tekrarlayan İşlemler — `tekrarlayan.tsx`
- Ayarlar, Panel ve Aylık Rapor ekranları başlıklarını veri/ayar durumuna göre oluşturuyor.

## Görev metninde mevcut olduğu belirtilen özellikler

- PIN/desen cihaz kilidi
- Sesli komut ve sesli not
- Kod/QR tarama
- Bildirim merkezi
- Çevrimdışı kuyruk
- Gelir tahmini
- Kredi kartı taksitleri
- IBAN girişi
- Döviz çevirici
- Hızlı ekle (QuickAdd/speed dial)
- Global arama
- Kaydırmalı satır eylemleri
- AnimatedNumber (odometer)
- Shimmer/skeleton
- Toast spring, draw-check, empty-state-float, bell-nudge, dock-icon-hop, scroll-edge-mask, goal-sparkle, page-enter/exit
- AI orbital hub ve haptic

## Yeni büyük özellikler ve çakışma notları

| İstenen rota | Kapsam | Mevcut kapsamla ilişki |
|---|---|---|
| `/teklif` | Teklif, PDF, paylaşım, durum ve işe dönüştürme | Kısmen eklendi: hizmet/malzeme kalemleri, KDV/iskonto, geçerlilik, durum akışı, PDF/paylaşım ve işe aktarma. PDF’de firma logosu/profil adı eklenmedi. |
| `/stok` | Ürün kartları, stok hareketleri, işe bağlama, fiyat geçmişi ve kritik stok uyarıları | Kısmen eklendi: çevrimdışı `work_records`, işe bağlama, kritik stoktan alış listesine ekleme ve `/alim` ekranından stoğa alma. Barkod tarayıcıdan hızlı arama henüz bağlanmadı; `/alim` eski demo alımlarını da gösteriyor. |
| `/karlilik` | İş bazlı net kâr ve marj analizi | `/rapor`, `/yevmiye`, `/giderler` ile veri paylaşmalı. |
| `/tahsilat` | Vade, yaşlandırma ve hatırlatma | `/borc` alacaklarıyla çakışır; ikinci veri kaynağı açılmamalı. |
| `/tekrarlayan` | Onaylı düzenli işlem şablonları | Eklendi: haftalık/aylık/yıllık gider ve müşteri tahsilatı, vade onayı, atlanan dönem sayısı, aylık sabit gider tahmini ve mevcut çevrimdışı yazma kuyruğu. Tekrarlanan kayıt açıklamasına idempotency işareti eklenir. |
| `/zarflar` | Kategori limitleri ve ay devri | `/giderler` bütçe/kategorileriyle tek kaynak kullanmalı. |
| `/belgeler` | Özel dosya kasası ve vade hatırlatmaları | Supabase Storage ve RLS gerektirir; bağlantı yokken prod kurulumu yapılamaz. |
| `/garanti` | İş garantisi ve servis dönüşleri | Kısmen eklendi: iş süresi/tarihi, kalan gün, paylaşılabilir metin kartı ve bakım teklifi. Bildirim ile PDF/QR kartı henüz yok. |
| `/muhasebe` | Dönem özeti ve dışa aktarma | `/rapor` ve mevcut CSV/PDF araçlarıyla ortak hesaplama kullanmalı. |
| `/saglik` | 0-100 skor, alt skorlar, haftalık öneriler ve geçmiş | Kısmen eklendi: 90 günlük kayıtlı cari/masraf akışlarından kurallı puan; nakit rezervi tahmindir, gerçek kasa/banka bakiyesi değildir. |

### Kodda doğrulanan örtüşmeler

- İş kârlılığı: `/rapor` tamamlanmış işler için fiyat, malzeme ve işe bağlanmış giderlerden `recordedContribution` hesaplıyor. Bu kayıtlı katkı hesabıdır; işçilik/gerçek net kâr tüm işlerde mevcut değil. Ayrı `/karlilik` eklenirse aynı hesabı kopyalamamalı.
- Tahsilat: `/borc` ödeme sözü CRUD akışını ve taksitleri içeriyor; `src/lib/finance.ts` alacak yaşlandırması sağlıyor. Yeni özellik mevcut borç/alacak kaynağına bağlanmalı.
- Bütçe zarfları: `/giderler` kategori ve ay bazında bütçe limitleri ile kullanım yüzdesini zaten saklıyor. `/zarflar` aynı limitleri tekrar tutmamalı; mevcut ekranı zenginleştirmeli.
- Mükerrerlik notu: `src/lib/work.ts` `inventory` ve `stock_movement` kayıt alt türlerini tanıyor; ancak `/alim` içinde bu envanter kayıtlarına bağlı stok ekranı bulunmadı. Stok için yeni kayıt modeli açmadan önce mevcut sorgu/DB RPC bağlantısı doğrulanmalı.

## Eklenecek küçük özellikler

1. Yuvarlama kumbarası
2. Hizmet/fiyat kataloğu
3. Müşteri etiketleri ve segmentleri
4. Toplu yevmiye ödeme listesi
5. Çırak devam/performans kartı
6. İşte önce/sonra fotoğraf karşılaştırması
7. Ödeme sözü takibi
8. Mükerrer kayıt uyarısı
9. Kayıtlı filtreler
10. Haftalık özet bildirimi
11. AES-GCM şifreli yedek
12. Ekipman amortismanı
13. Araç km/yakıt defteri
14. Sessiz saatler
15. Özel gün mesaj kısayolu
16. İşi tekrarla/klonla
17. Ödeme yöntemi dağılımı
18. Gün sonu kasa sayımı
19. Android uzun basma kısayolları (önceki web-only kapsam nedeniyle Android kapsam dışı)
20. Gizlilik modu

## Animasyon ve tasarım kapsamı

İstenen 30 öğe: paylaşılan kart geçişi, kenardan geri/parallax, sıvı dock göstergesi, küçülen başlık, yön farkında geçiş, çizgi grafik çizimi, donut açılışı, sıralı barlar, sparklines, takvim ısı haritası, çoklu halkalar, kasa dalgası, küçük konfeti, para uçuşu, mıknatıslı buton, basılı tutarak onay, kart tilt/parlama, toggle morph, floating label/hata/tik, delta flaşı, pull-to-refresh, uzun basma menüsü, FLIP sıralama, aurora, Glass katmanları, dairesel tema geçişi, 6 vurgu teması, tipografi/tutar biçimi, 6 boş durum çizimi, genişleyebilir durum hapı.

Hareket ayarı, azaltılmış hareket tercihi, düşük bellek sadeleştirmesi ve erişilebilirlik ortak gereksinimlerdir. Tek tek öğeler var olan animasyonlarla çakışma açısından kontrol edilmeden eklenmemelidir.

## Uygulama ve erişim sınırları

- Yeni veri tabloları için ekleyici migration, kullanıcıya ait RLS ve güncel tipler gerekir.
- Bu oturumda Supabase bağlantı aracı yok; production şeması veya Storage politikaları değiştirilemez.
- Yayıma giden web değişiklikleri için mevcut repo/deploy akışı ayrıca doğrulanmalıdır.
- Android maddeleri, önceki açık “yalnızca Vercel/web” kapsamı nedeniyle uygulanmayacaktır.
