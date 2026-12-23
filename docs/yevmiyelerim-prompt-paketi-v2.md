# Yevmiyelerim – Prompt Paketi v2

Not: Önceki F1–F50 özelliklerinin hepsi "Saha atölyesi" (/atolye) içinde mevcut. Bu pakette yalnızca YENİ olanlar var (F51–F100, D51–D100, A51–A100).
Kullanım: ANA PROMPT'u kopyala, sonra "F51-F55 yap" gibi parça parça iste.

---

## ANA PROMPT (kopyala)

```
Proje: Yevmiyelerim (React+TS, Vite, TanStack Router, Supabase+RLS, Capacitor, Tailwind/shadcn). Mevcut kalıplar: src/routes/_authenticated/*.tsx, lib/app-navigation.ts, lib/work.ts, FormDrawer, lib/language.tsx (TR/EN), motion.ts, styles.css, scripts/migrate-db.mjs. Mevcut "Saha atölyesi" (/atolye?modul=N, src/core/Studio.tsx + tools.ts, 50 modül) yapısını örnek al: yeni araçlar buraya modül olarak (51+) eklenebilir; büyük olanlar ayrı route olsun.

GÖREV: Yalnız istediğim numaraları uygula (örn "F51-F55", "D51-D60", "A51-A58"). Daha önce var olan bir şeyi tekrar yazma, önce kontrol et ve atla.

KURALLAR:
- Yeni özellik: modül/route + nav girişi + Supabase tablosu (RLS, profil kapsamlı, migrate-db.mjs idempotent) + boş/yükleniyor/hata durumu + çevrimdışı kuyruk + TR/EN metin + 1 test.
- Mevcut işlev, veri ve testleri bozma; kapsam dışı yeniden yazım yok; ek bağımlılık minimum.
- Animasyon yalnız transform/opacity, 150–300ms, prefers-reduced-motion + "hareketi azalt" ayarına saygı.
- Dokunma hedefi ≥44px, kontrast AA, koyu/açık tema uyumlu.
- Her parça sonunda `npx tsc --noEmit && npm run lint && npm test`; hatayı kendin düzelt.
- Soru sorma, varsayımı tek satırda belirt. Çıktı: yalnız değişen dosyalar + migration özeti + test sonucu (kısa).

=== F51–F100: 50 YENİ ÖZELLİK ===
F51 Müşteri güven skoru: ödeme davranışından 0–100 puan, renk rozeti
F52 Tahsilat tahmini: müşteri geçmişine göre "ne zaman öder" tarihi
F53 Teklif kazanma oranı analizi (teklif→iş dönüşümü, ortalama indirim)
F54 Pazarlık simülatörü: indirim yüzdesi kâra etkisini anında göster
F55 Başabaş hesaplayıcı: iş için minimum kabul edilebilir fiyat
F56 Saatlik gerçek kazanç: yol + bekleme + işçilik dahil net saat ücreti
F57 Yol/bekleme zaman kaybı kaydı ve haftalık kayıp raporu
F58 Mevsimsel iş planlayıcı: aya göre iş fırsatı önerileri
F59 Malzeme fiyat geçmişi: aynı ürünün fiyat trend grafiği
F60 Malzeme fiyat alarmı: hedef fiyata düşünce bildirim
F61 Çalışan avans/borç taksit planlayıcı (maaştan otomatik kesinti önerisi)
F62 Ortak iş kâr paylaşımı: usta-usta oran hesabı + mutabakat özeti
F63 Dükkân/atölye ortak gider paylaşımı (kira, elektrik)
F64 İş şablonları: banyo/mutfak/boya gibi adım, süre, malzeme listesi hazır
F65 İş aşaması zaman çizelgesi: foto + tarih akışı, müşteriyle paylaşım
F66 Ek iş (variation) kaydı: ek fiyat + müşteri onayı + imza
F67 Müşteri onay akışı: değişiklik talebi gönder, onay/ret durumu izle
F68 Müşteri iş talebi formu: QR/link ile müşteri kendi doldurur
F69 Online randevu sayfası: müşteri uygun saati seçer
F70 Garanti sonrası servis talebi formu (müşteri tarafı)
F71 Yorum kartı üretici: anket puanından paylaşılabilir görsel
F72 Sosyal medya şablonları: önce/sonra → hazır paylaşım görseli
F73 İlan/reklam metni üretici (hizmet + bölge + güven noktaları)
F74 Rakip fiyat notları: bölge/iş bazlı karşılaştırma tablosu
F75 Birim dönüştürücü: inç-mm, boru/vida ölçü tabloları, pafta-m²
F76 Teknik tablo kütüphanesi: kablo kesit-akım, boru çap-debi, vida-tork
F77 Birim sarfiyat rehberi: 1 m² için boya/seramik/alçı miktarı
F78 Kuruma/bekleme zamanlayıcı: boya, şap, kür süresi + bildirim
F79 Hava uygunluk uyarısı: yağış/rüzgârda dış iş erteleme önerisi
F80 Gün doğumu/batımı: dış iş için çalışma penceresi planlayıcı
F81 Site yönetimi kuralları: gürültü saatleri, asansör kuralı hatırlatma
F82 Bina bilgi kartı: kapıcı, kat, kapı kodu notu, yönetici telefonu
F83 Şifreli erişim kasası: müşteri bina/anahtar kodları (biyometrik kilit)
F84 Ev dosyası: müşteri evinin oda ölçüleri ve notları kalıcı profil
F85 Müşteri cihaz envanteri: kombi/klima model-seri-garanti + servis hatırlatma
F86 Toplu bakım hatırlatma: seçili müşterilere şablonlu mesaj
F87 Toplu kampanya mesajı: bayram indirimi, liste + WhatsApp şablonu
F88 İndirim kodu üretici: müşteriye özel kupon, kullanıldı işaretleme
F89 Müşteri sadakat puanı: iş başına puan, ödül eşiği
F90 Kapora takibi: alınan ön ödeme, iade koşulu, kalan tutar
F91 Serbest meslek makbuzu üretici: numaralı, PDF
F92 Cari mutabakat mektubu: bakiye onay PDF + imza
F93 Gider bütçe limitleri: kategori limiti, aşımda uyarı
F94 Sabit gider dağıtımı: aylık kira/abonelik işlere pay olarak yansır
F95 Acil durum fonu hesaplayıcı: kaç aylık giderin karşılanıyor
F96 BES/emeklilik hedef simülatörü
F97 Alet satın alma vs kiralama karar hesaplayıcı
F98 Araç depo envanteri: bagajdaki alet/malzeme, eksik uyarısı
F99 Sensör seti: su terazisi, açı ölçer, pusula (telefon sensörleri)
F100 Ortam ölçer: ses seviyesi (dB) ve ışık (lux) ölçümü, iş kaydına ekleme

=== D51–D100: 50 UYGULAMA TASARIM ÖNERİSİ (var olanı atla) ===
D51 View Transitions API ile sayfalar arası paylaşılan eleman geçişi
D52 Scroll-driven animasyon: kaydırmayla beliren kartlar, küçülen başlık
D53 Gerçek yay fiziği (spring) ile tüm sürükle-bırak etkileşimleri
D54 Fotoğraftan dinamik vurgu rengi (müşteri/iş kartı renklendirme)
D55 Yoğunluk ayarı: rahat / normal / sıkı liste görünümü
D56 Büyük başlıklı "büyüyen" arama çubuğu, sonuçlar canlı süzülür
D57 Kart yığını (stack) görünümü: iş kartlarını kaydırarak ele
D58 Zaman çizelgesi bileşeni: dikey çizgi + düğüm animasyonu
D59 Gradyan ilerleme halkaları (iş tamamlanma, hedef)
D60 Isı haritası takvim bileşeni (gün yoğunluğu)
D61 Cam derinliği: üst katman bulanıklığı kaydırmaya göre artar
D62 Mikro etkileşim: sil düğmesine basılı tut → dolan halka onayı
D63 Etkileşimli grafik: parmakla gezdirince dikey çizgi + tooltip
D64 Grafikte dönem geçişi (hafta/ay/yıl) morph animasyonu
D65 Akıllı boş durum: kullanıcıya göre bir sonraki adımı öner
D66 İlk kullanım turu: spotlight vurgulu, atlanabilir mini rehber
D67 Başarı rozetleri/seri (streak) ekranı, nazik kutlama
D68 Konfetiyi yalnız büyük kilometre taşlarında kullan (ilk 10. iş, hedef)
D69 Ekran içi "geri al" şeridi tüm silme/düzenlemelerde
D70 Kaydet düğmesi durumları: bekle → kaydediliyor → tamamlandı morph
D71 Çevrimdışı görünüm: eşitleme durum şeridi + bekleyen sayacı animasyonu
D72 Para birimi girişi: binlik ayraç canlı, imleç sıçramaz
D73 Hızlı ekle FAB: yay açılan radyal menü
D74 İki parmak yakınlaştır ile liste yoğunluğu değiştir
D75 Haptik haritası: başarı/uyarı/hata için farklı titreşim kalıpları
D76 Alt dock'u özelleştirme: sürükle-sırala, sık kullanılanı sabitle
D77 Panel widget düzenleyici: kartları sürükle, gizle, yeniden boyutla
D78 Günün saatine göre otomatik tema tonu (sabah sıcak, gece soğuk)
D79 Tablet/yatay mod düzeni: iki sütun, yan panel
D80 Büyük ekranda klavye kısayolları ve komut paleti
D81 Yazdırma/PDF çıktıları için tek tasarım şablonu (logo, renk, altbilgi)
D82 Paylaşım kartları: marka renkli, QR'lı tek tasarım dili
D83 Müşteri portalı teması: kullanıcı logosu/rengi ile markalı
D84 Sayfa yüklemede içerik-bilinçli skeleton (gerçek düzenle aynı)
D85 Görsel yükleme: bulanıktan netleşen (blur-up) geçiş
D86 Uzun listelerde sanallaştırma + yumuşak kaydırma konumu koruma
D87 Sekmeler arası kaydırma konumunu hatırla
D88 Tüm tarih/saatler için tutarlı göreli gösterim ("2 gün önce")
D89 Renk körü modu: desen/ikonla durum ayrımı
D90 Okunabilirlik modu: disleksi dostu yazı tipi seçeneği
D91 Dil değişiminde akıcı (layout shift yok) metin geçişi
D92 Form hataları: alan üstünde nazik satır içi mesaj + otomatik odak
D93 Çoklu seçimde alt eylem çubuğu yaylanarak açılır
D94 Sayı klavye türleri: tel, para, ondalık doğru klavye
D95 Mikro kopyalama: dokununca kopyala + tik animasyonu
D96 Durum çubuğu/güvenli alan renk uyumu (Android/iOS)
D97 Splash → uygulama geçişi kesintisiz (aynı logo, aynı arka plan)
D98 Düşük pil/veri tasarrufu modunda hafif görünüm
D99 Animasyon bütçesi: ekranda aynı anda en fazla 3 hareketli öğe
D100 Tasarım denetimi: tüm ekranları tara, tutarsız boşluk/renk/ikonu düzelt

=== A51–A100: 50 YAPAY ZEKA TASARIM/ANİMASYON ÖNERİSİ (var olan OrbitDust/ai-hub'ı geliştir, tekrar yazma) ===
A51 AI çekirdeği: ham WebGL fragment shader ile akışkan, gerçek zamanlı gürültü (noise) küresi, ek kütüphanesiz
A52 Çekirdek yüzeyinde ses/durum yoğunluğuna bağlı dalgalanma
A53 Çevresinde fresnel kenar ışıması ve hafif yansıma
A54 Düşünürken çekirdeğin içinde dönen enerji ağı (düğüm-çizgi)
A55 "Düşünce izi" paneli: adımlar tek tek belirir (veriyi okudu, hesapladı, kontrol etti)
A56 Araç çağrısı kartları: AI hangi sayfadan veri çektiğini canlı gösterir
A57 Veri akışı animasyonu: kayıtlardan çekirdeğe parçacık hattı
A58 Kaynak çipleri: dokununca ilgili kayda ışık hattıyla geçiş
A59 AI hafıza grafiği: öğrenilen tercihleri düğüm ağı olarak göster, silinebilir
A60 Güven halkası: cevabın kesinlik oranını halka ile göster
A61 Belirsiz cevapta nazik "emin değilim" bulanık kenar efekti
A62 Cevap kartı türleri: sayı, tablo, grafik, liste, eylem — her biri kendi animasyonuyla
A63 Sayısal cevapta büyük sayı odometre + karşılaştırma oku
A64 Cevap içi mini grafik çizilme animasyonu
A65 Önerilen eylem düğmeleri parlayan kenarlıkla, tek dokunuşla uygula
A66 Eylem uygulanınca değişen kaydı ışıklı vurgu ve geri al şeridi
A67 Sesli mod tam ekran: küre + canlı altyazı
A68 Dinlerken küre mikrofon ses frekansına göre şekil değiştirir (analyser)
A69 Konuşurken küre dudak senkronu gibi nabız atar
A70 Sessizlik algılanınca küre sakinleşir, otomatik gönder
A71 Düşünürken dönen ipucu cümleleri ("Bu ayki giderlere bakıyorum…")
A72 Cevap akarken kelime kelime yumuşak belirme (blur → net)
A73 Kod/formül/tablo bloklarında satır satır yazılma
A74 Tablo cevaplarında satırların sırayla belirmesi
A75 Çoklu adım görevlerinde yatay ilerleme izi (noktalar bağlanır)
A76 Uzun görevlerde arka plan çubuğu: ekran kilitlense de ilerleme bildirimi
A77 "AI düşünüyor" durumunda ekran kenarında ince dönen ışık çizgisi
A78 Mesaj balonlarında yazar-türü ayrımı: AI cam + gradyan, kullanıcı düz
A79 Mesaj uzun basış menüsü: kopyala, tekrar sor, kaynak, geri bildirim
A80 Yeniden oluşturma: eski cevap solar, yenisi aynı yerde belirir
A81 Önerilen sorular bağlama göre değişir (gün, sayfa, son işlem)
A82 Ekrandaki sayfaya duyarlı AI: her sekmede küçük "bunu AI'a sor" çipi
A83 Seçili kayıt üstünde AI hızlı aksiyonu (özetle, mesaj yaz, hata bul)
A84 Fotoğraf yüklenince tarama çizgisi + algılanan alanlarda kutu vurgusu
A85 Fiş/fatura analizinde alan alan dolan form animasyonu
A86 Belge özetleme: belge katlanır, ana noktalar belirir
A87 AI günlük özeti: panelde canlı yazılan, her gün farklı kart
A88 Proaktif uyarı: vadesi yaklaşan alacak için AI nabız efektli bildirim
A89 Akıllı bildirim zamanlaması göstergesi ("en uygun saat")
A90 AI ses kişiliği ve ton seçici (resmi, samimi, kısa) canlı önizleme
A91 AI tema rengi seçici: çekirdek rengi tüm uygulama vurgusuna yansır
A92 Gece modunda kısık parıltı, pil dostu çekirdek
A93 Düşük cihaz: statik gradyan küre, parçacık yok, shader kapalı
A94 Hareketi azalt: yalnız renk geçişi, dönen/akan öğe yok
A95 Ekran okuyucu: durum değişimi aria-live, cevap akışı duraklatılabilir
A96 Gizlilik şeridi: "hangi veri okundu" listesi + kilit animasyonu
A97 Çevrimdışı AI durumu: küre sönük, yerel yanıt modu rozeti
A98 Hata durumu: küre kırmızı değil nazik turuncu, "tekrar dene" çipi
A99 AI açılış sekansı (1 sn): ışık noktası → küre, ilk açılışta tek sefer
A100 Tüm AI ekranı için tek bileşen seti: Core, Orbit, Bubble, Chip, Trace, ToolCard, Pulse
```

---

## HATA TARAMA + DÜZELTME PROMPTU (kopyala)

```
Projeyi baştan sona denetle ve düzelt. Sırayla:
1) `npm ci && npx tsc --noEmit && npm run lint && npm test`; tüm hata/uyarıyı gider.
2) src/routes/_authenticated altındaki her sayfa ve src/core/Studio.tsx'teki her atölye modülü (1–50): boş/yükleniyor/hata durumu, çalışmayan buton, bağlanmamış form, yanlış hesap (para, tarih, saat dilimi, yuvarlama), kırık link/rota (/atolye?modul=N), tekrar eden route (gizlilik/gizlilik-politikasi, hesap-sil/hesap-silme, kullanim-kosullari/kullanim-sartlari), kullanılmayan kod.
3) Supabase: RLS boşlukları, eksik indeks, insert/update karışıklığı, migrate-db.mjs idempotentliği, yeni modül tablolarının RLS'i.
4) Çevrimdışı kuyruk, bildirimler, izin istemleri (kamera, mikrofon, konum, sensör), Capacitor geri tuşu, klavye, güvenli alan, deep link, widget.
5) Müşteri portalı/paylaşım linkleri: token süresi, iptal, yetkisiz erişim testi.
6) Performans: gereksiz render, uzun liste sanallaştırma, lazy-load, bundle boyutu (Studio.tsx 770+ satır: modülleri ayrı dosyalara/lazy bölmeyi öner), canvas/animasyon görünmezken durur.
7) i18n: çevrilmemiş TR/EN metin. Erişilebilirlik: etiket, odak, kontrast, reduced-motion.
Kurallar: kullanıcı verisini silme, kapsam dışı yeniden yazım yok, küçük commit. Sonda tablo: dosya | sorun | çözüm | test. Doğrulanamayanı "doğrulanamadı" yaz, uydurma.
```

---

## Token tasarrufu
- Her seferinde yalnız aralık iste: `F51-F55 yap`, sonra `Devam: F56-F60`.
- "Yalnız değişen dosyaları göster" ifadesi çıktıyı ciddi kısaltır.
- Tam hata denetimini en sonda bir kez çalıştır; arada sadece 1. maddeyi (tsc+lint+test) iste.