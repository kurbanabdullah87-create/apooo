# Yevmiyelerim – Tek Parça Prompt Paketi

Kullanım: Aşağıdaki **ANA PROMPT** bloğunu kopyala, kodlayan AI'a ver. Liste maddeleri numaralıdır; "F1-F5 yap" gibi parça parça iste (token tasarrufu).

---

## ANA PROMPT (kopyala)

```
Proje: Yevmiyelerim (React+TS, Vite, TanStack Router, Supabase+RLS, Capacitor, Tailwind/shadcn). Mevcut kalıpları kullan: src/routes/_authenticated/*.tsx, lib/app-navigation.ts (FEATURE_NAV), lib/work.ts (useRecords/useSaveRecord), FeaturePage, FormDrawer, lib/language.tsx (TR/EN), motion.ts, styles.css, scripts/migrate-db.mjs.

GÖREV: Aşağıdaki 3 listeyi uygula. Yalnız benim istediğim numaraları yap (örn "F1-F5", "D10-D20", "A1-A8"). İstemediğim her şeyi bırak.

KURALLAR (her madde için):
- Yeni özellik = ayrı sekme/route + nav girişi + Supabase tablosu (RLS, profil kapsamlı, migrate-db.mjs idempotent) + boş/yükleniyor/hata durumu + çevrimdışı kuyruk + TR/EN metin + 1 test.
- Mevcut işlevi, veriyi ve testleri bozma; kapsam dışı yeniden yazım yok.
- Animasyon yalnız transform/opacity, 150–300ms, prefers-reduced-motion'a saygı.
- Dokunma hedefi ≥44px, kontrast AA, koyu/açık tema uyumlu, ek bağımlılık minimum.
- Her madde sonunda: `npx tsc --noEmit && npm run lint && npm test`; hatayı kendin düzelt.
- Soru sorma; makul varsayım yap ve tek satırda belirt. Çıktı: dosya listesi + migration özeti + test sonucu (kısa).

=== F: 50 YENİ ÖZELLİK (uygulamada hiç altyapısı yok) ===
F1 İSG kontrol listesi: risk şablonları, foto, ekip imzası, PDF
F2 Kesim/fire optimizasyonu: boru/profil/plaka boyu, görsel kesim planı
F3 Dijital kartvizit: profil, QR, WhatsApp/ara/yol tarifi
F4 Araç & yakıt: km, tüketim, TL/km, muayene-sigorta tarihi
F5 Hedef kumbarası: hedef bazlı birikim, tahsilattan yüzde ayırma
F6 Müşteri portalı: süreli salt-okunur link (iş durumu, foto, bakiye), iptal edilebilir
F7 Belge & sigorta cüzdanı: ehliyet/SRC/usta belgesi, bitiş hatırlatma
F8 Vergi & SGK takvimi: KDV/stopaj/Bağ-Kur tarihleri, tahmini vergi ayrımı
F9 Fotoğraf üzerine ölçü/çizim/ok annotasyonu
F10 Önce/sonra galeri + paylaşılabilir portfolyo
F11 Müşteri memnuniyet anketi (QR/link) + puan ortalaması
F12 Ekip duyuru/mesaj panosu
F13 İş bazlı karlılık analizi (gelir-gider-işçilik)
F14 Hizmet kataloğu: birim fiyatlı iş kalemleri
F15 Çek & senet takibi: vade, tahsil/ciro durumu
F16 Vadesi geçen alacak için WhatsApp hatırlatma asistanı (şablonlu)
F17 Alt taşeron yönetimi + taşeron hakedişi
F18 Hakediş / ilerleme ödemesi hesaplayıcı (% tamamlanma)
F19 Hava nedeniyle kayıp gün günlüğü ve iş süresi etkisi
F20 Nakit akışı tahmin takvimi (gün gün)
F21 İş yoğunluğu ısı haritası (sezonsallık)
F22 Keşif formu: müşteri evi ölçü + foto + not + teklif taslağı
F23 Teslim tutanağı + müşteri dijital imzası (PDF)
F24 Müşteri kaynak takibi (nereden geldi) + yönlendirme istatistiği
F25 Müşteriye bayram/doğum günü mesaj hatırlatıcısı
F26 Hurda/atık malzeme satış kaydı
F27 Çalışan performans puanı ve rozet sistemi
F28 Net-brüt maaş/ücret simülasyonu
F29 Çalışan izin hakkı ve izin bakiyesi takibi
F30 Kamera ile renk yakalama → RAL/Pantone yakın eşleşme
F31 Kamera ile mesafe/yükseklik ölçümü (basit AR cetvel)
F32 Sayaç okuma kaydı (su/elektrik/doğalgaz) + tüketim grafiği
F33 Fiş/fatura OCR → otomatik gider taslağı
F34 Basit mekan kroki çizici (oda, kapı, pencere, ölçü)
F35 İş başına kronometre (başlat/duraklat, süre kaydı)
F36 Günlük yorgunluk/ruh hâli check-in + mola/ergonomi hatırlatma
F37 Haftalık özet raporu: otomatik hazırla, WhatsApp/PDF paylaş
F38 Usta-ustaya iş devri/paylaşım panosu
F39 Bölgesel usta rehberi (meslek + mahalle, güvenilirlik puanı)
F40 Enflasyon/fiyat artışına göre fiyat güncelleme önerisi
F41 Periyodik servis/bakım sözleşmesi planlayıcı (müşteri için)
F42 Müşteri harita görünümü: cari pinleri, bölge bazlı yoğunluk
F43 Altın/gümüş/birikim varlık takibi
F44 QR etiket üretici (alet/kutu/depo) + yazdırma
F45 Usta not defteri: etiketli, aranabilir teknik şartname/formül notları
F46 Sesli günlük → otomatik özet ve yapılacak listesi
F47 Acil durum paneli: tek dokunuş 112, konum paylaşımı, acil kişi
F48 Şifreli yedekleme: dışa/içe aktar, otomatik hatırlatma
F49 Android ana ekran widget'ı: bugünkü iş, bakiye, sonraki randevu
F50 Yıllık "özet kart" (paylaşılabilir görsel: iş sayısı, kazanç, rekor ay)

=== D: 50 UYGULAMA TASARIM ÖNERİSİ ===
D1 Tek tasarım token seti: 4/8px boşluk, 3 yarıçap, 3 gölge
D2 Tipografi hiyerarşisi (başlık/alt/gövde/etiket) + rakamlarda tabular-nums
D3 Kartlarda yumuşak cam efekti ve ince kenarlık
D4 Koyu temada gerçek koyu yüzey katmanları (elevation)
D5 Açık temada sıcak nötr arka plan, göz yormayan kontrast
D6 Vurgu renginin tüm uygulamada tek kaynaktan yönetimi
D7 Panelde "bugün" odaklı hero kart (bakiye + sonraki iş)
D8 Alt dock: aktif sekmede kayan hap göstergesi + ikon zıplaması
D9 Sekme geçişinde yönlü kayma animasyonu
D10 Kartlar için stagger giriş (40ms aralık)
D11 Sayılar için odometre/sayma animasyonu
D12 Skeleton shimmer, içerik şekline uygun
D13 Bottom-sheet formlar: yay hareketi + sürükleyerek kapatma
D14 Liste öğesinde kaydırma aksiyonları + renkli geri bildirim
D15 Silme/ekleme'de yumuşak yükseklik animasyonu
D16 Hareketli ve CTA'lı boş durum illüstrasyonları
D17 Başarı anlarında mikro kutlama (tik çizimi, konfeti hafif)
D18 Hata durumlarında nazik sallanma + net düzeltme önerisi
D19 Form alanlarında yüzen etiket + anlık doğrulama
D20 Para girişi için büyük numerik tuş takımı
D21 Tarih seçici: hızlı çipler (bugün, dün, bu hafta)
D22 Filtre çipleri yatay kaydırma + seçili sayacı
D23 Grafiklerde çizgi çizilme animasyonu ve dokunmatik ipucu
D24 Gelir/gider için tutarlı renk dili (yeşil/kırmızı + ikon, renk körü dostu)
D25 Kart üstünde sparkline mini trendler
D26 Sticky başlık, kaydırınca küçülen büyük başlık
D27 Pull-to-refresh özel animasyonu
D28 Dokunma geri bildirimi: haptik + ripple + basılma ölçeği
D29 Sayfa başı ilerleme çubuğu (yükleme)
D30 Başlangıçta marka açılış animasyonu (kısa, atlanabilir)
D31 Ayarlarda canlı tema/vurgu rengi önizleme
D32 Yazı boyutu ayarı (A- A+) tüm arayüzde ölçeklenir
D33 Tek elle kullanım modu: aksiyonlar alta
D34 Arama: son aramalar, öneri çipleri, sonuç vurgulama
D35 Komut paleti (hızlı ekle / hızlı git) alt çekmecede
D36 Rozet ve sayaç animasyonları (bildirim zili sallanma)
D37 Toast'lar: geri al düğmeli, kayarak kapanan
D38 Onay diyaloglarında tehlike rengi ve net metin
D39 Ekran ortası yerine alt konumlu diyaloglar (mobil ergonomi)
D40 Kaydırmada parallax hero ve yumuşak gölge değişimi
D41 Avatar/profil: baş harf gradyanı + durum noktası
D42 Takvimde iş yoğunluğuna göre gün noktaları
D43 Yeniden boyutlandırılabilir bölüm kartları (daralt/genişlet animasyonu)
D44 Etiket (badge) sistemi: durum renkleri + ikon, tek bileşen
D45 İkon seti tek ağırlıkta, 24px ızgarada, tutarlı
D46 Ekran okuyucu etiketleri ve odak sırası düzeni
D47 Yüksek kontrast modu seçeneği
D48 Hareket yoğunluğu ayarı: tam / azaltılmış / kapalı
D49 Düşük cihaz modu: gölge/blur/animasyon otomatik hafifler
D50 Tüm ekranlar için tek "tasarım denetimi" geçişi: hizalama, boşluk, taşma

=== A: 50 YAPAY ZEKA TASARIM/ANİMASYON ÖNERİSİ ===
A1 Merkezde nefes alan akışkan gradyan "AI çekirdeği" küresi
A2 Çekirdek çevresinde 2–3 dönen yörünge halkası
A3 Yörüngede ikonlu kapsam düğümleri (iş, cari, kasa…) ve seçilince ışık hattı
A4 Boşta durumu: yavaş nefes + hafif parıltı
A5 Dinliyor durumu: ses seviyesiyle büyüyen küre + dalga formu
A6 Düşünüyor durumu: halkalar hızlanır, parçacıklar çekirdeğe akar
A7 Cevaplıyor durumu: dışa yayılan kıvılcım dalgası
A8 Parçacık alanı (canvas), görünmezken durur
A9 Arka planda yavaş hareket eden aurora/mesh gradyan
A10 Koyu temada neon kenar ışıması, açık temada pastel cam
A11 AI mesajları: cam balon + gradyan kenarlık + ✦ rozeti
A12 Akış (stream) şeklinde yazma + parlayan imleç noktası
A13 "Düşünüyor" adımları: "Kayıtlar okunuyor… Hesaplanıyor…" etiketi
A14 Üç noktalı dalga yükleme göstergesi
A15 Cevapta sayılar vurgulu ve sayma animasyonlu
A16 Cevap içi mini grafik/sparkline kartı
A17 Aksiyon düğmeleri (forma git, kaydet) cevap altında parlayan çip
A18 Öneri çipleri yatay kayar, dokunuşta ışık dalgası
A19 Mikrofon düğmesi: titreşen halka + gerçek zamanlı transkript
A20 Ses sırasında ekran kenarlarında renkli ışıma
A21 Kapsam değişince çekirdek rengi yumuşak geçişle değişir
A22 Mesaj gelirken hafif odaklanma (arka plan bulanıklaşır)
A23 AI avatarı: yüz yok, ifade veren ışık deseni (gülümseme/merak)
A24 Hata olunca kırmızı yerine nazik turuncu titreşim + yeniden dene
A25 Boş sohbet: dönen örnek soru kartları
A26 Sohbet geçmişi: zaman çizelgesi gibi kayan kartlar
A27 "Güven göstergesi": cevabın hangi kayıttan geldiğini gösteren kaynak çipleri
A28 Kaynak çipine dokununca ilgili kayda ışık hattıyla geçiş
A29 Panelde küçük yüzen AI düğmesi (FAB) sürekli hafif nefes alır
A30 FAB açılırken küre → tam ekran sohbet dönüşümü (shared element)
A31 Günlük AI özeti: panelde canlı yazılan "bugünün özeti" kartı
A32 Uyarı kartları: AI "dikkat" bildirimi, nabız efektli kenar
A33 Tahmin grafiği çizilirken tarama (scan) çizgisi animasyonu
A34 Dosya/fiş analizinde tarama çizgisi + bulunan alanlarda kutu vurgusu
A35 Sesli yanıtta küre dalga ile senkron
A36 Komut tanındığında "yakalandı" mikro animasyonu (halka sıçraması)
A37 Çoklu adımlı görevde ilerleme izi (adım noktaları yanar)
A38 Onay isteyen eylemlerde tutup-basılı-tut onay animasyonu
A39 Gizlilik rozeti: "verin cihazında işlendi" kilit animasyonu
A40 AI "öğreniyor" göstergesi: tercihlerine göre nokta ağı büyür
A41 Kişiselleştirilebilir AI rengi/adı/kişiliği ayarı
A42 Mesaj tepkileri (👍👎) ve düzeltme için yumuşak kart açılımı
A43 Cevabı kopyala/paylaş: kısa onay dalgası
A44 Yazarken öneri tamamlama (ghost text) ve sekmeyle kabul
A45 Karanlıkta "gece modu" kısık parıltı, pil dostu
A46 Düşük cihaz/pil tasarrufu: statik küre, parçacık sıfır
A47 Hareketi azalt: küre sabit gradyan, yalnız renk geçişi
A48 Ekran okuyucu: durum değişimleri aria-live ile duyurulur
A49 Açılışta AI uyanma sekansı (1.2 sn, atlanabilir)
A50 Tüm AI ekranları için tek "AI tasarım dili" bileşen seti (Core, Orbit, Bubble, Chip, Pulse)
```

---

## HATA TARAMA + DÜZELTME PROMPTU (kopyala)

```
Projeyi baştan sona denetle ve düzelt. Sırayla:
1) `npm ci && npx tsc --noEmit && npm run lint && npm test`; tüm hata/uyarıyı gider.
2) src/routes/_authenticated altındaki her sayfayı incele: boş/yükleniyor/hata durumu, çalışmayan buton, bağlanmamış form, yanlış hesap (para, tarih, saat dilimi, yuvarlama), kırık link/rota, tekrar eden route (gizlilik/gizlilik-politikasi, hesap-sil/hesap-silme, kullanim-kosullari/kullanim-sartlari), kullanılmayan kod.
3) Supabase: RLS boşlukları, eksik indeks, insert/update karışıklığı (useUpsert insertOnly), migrate-db.mjs idempotentliği.
4) Çevrimdışı kuyruk, bildirimler, izin istemleri, Capacitor geri tuşu, klavye, güvenli alan, deep link (com.sahav2.app://auth-callback).
5) Performans: gereksiz render, uzun liste sanallaştırma, lazy-load, bundle boyutu.
6) i18n: çevrilmemiş TR/EN metinler. Erişilebilirlik: etiket, odak, kontrast.
Kurallar: kullanıcı verisini silme, kapsam dışı yeniden yazım yok, küçük commit. Sonda tablo: dosya | sorun | çözüm | test. Doğrulanamayanı "doğrulanamadı" yaz, uydurma.
```

---

## Token tasarrufu ipuçları
- Her seferinde tüm listeyi değil, sadece istediğin aralığı yaz: `F1-F5 yap`, `D1-D12 yap`, `A1-A10 yap`.
- Bir parça bitince `Devam: F6-F10` de; AI önceki kodu tekrar yazmasın diye "yalnız değişen dosyaları göster" ekle.
- Her parça sonunda hata promptunun sadece 1. maddesini (tsc+lint+test) çalıştırtmak yeterli; tam denetimi en sonda bir kez yap.
