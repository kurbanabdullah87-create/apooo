# Prompt 1800 · Parça 001–050

Kaynak maddelerin ilk 50 tanesi sırayla incelendi. Uygulama durumları, kapsam dosyasındaki kod incelemesine göre kaydedildi. Android ve Play Console işleri önceki web-only yayın kapsamının dışında tutulur.

## 001

**İstek:** src/components/app/AppShell.tsx — Alt dock (glass-dock) ikonlarına aktif sekmeye geçişte 2px yükseklikte kayan pill indicator ekle; layoutId yerine CSS transform: translateX ve cubic-bezier(.22,1,.36,1) 240ms kullan. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: reduced-motion-aware 240ms sliding dock indicator

## 002

**İstek:** src/components/app/AppShell.tsx — Üst sticky header kaydırma (scrollY > 12) durumunda border-bottom opaklığını 0'dan 0.85'e ve box-shadow derinliğini yumuşak 180ms transition ile artır. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: sticky header reacts after 12px scroll

## 003

**İstek:** src/components/app/AppShell.tsx — Mobil alt menüde uzun basmada (onPointerDown 350ms) hafif scale(0.92) baskı efekti ve haptic.ts üzerinden hafif titreşim + mini etiket tooltip açılışı ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: 350ms dock hold + haptic label

## 004

**İstek:** src/components/app/AppShell.tsx — Sayfa geçişlerinde app-page-enter animasyonuna ek olarak önceki rotanın çıkışında 100ms opacity: 0 fade-out köprüsü ekleyerek ani zıplamayı kaldır. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** İncelenecek

## 005

**İstek:** src/components/app/AppShell.tsx — Sol/sağ kenar çekmecesi (drawer) açılırken arka plan karartmasına backdrop-filter: blur(6px) ve içeriğe translateX + opacity 220ms senkron animasyonu ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: notification drawer uses Radix Sheet blur and slide

## 006

**İstek:** src/components/app/AppShell.tsx — Çevrimdışı (offline) banner'ı offline.ts tetiklendiğinde üstten max-height + translateY(-100%) -> 0 ile sarsıntısız kaydırarak aç. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: persistent status wrapper collapses via max-height/translate/opacity and disables motion for reduced-motion users

## 007

**İstek:** src/components/app/GlobalSearch.tsx — Global arama modalı (cmdk) açılışında ölçeklenmeyi scale(0.96) -> scale(1) + opacity 160ms yap; sonuç satırlarına ilk 8 öğe için 20ms kademeli animation-delay ver. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: 180ms entrance and 20ms stagger (subtle scale)

## 008

**İstek:** src/components/app/GlobalSearch.tsx — Arama inputu boşken son arananlar çiplerine hover/active anında translateY(-1px) ve hafif primary border parlaması ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: device-local recent search chips

## 009

**İstek:** src/components/app/NotificationCenter.tsx — Bildirim zili ikonunda okunmamış sayı > 0 iken her 8 saniyede bir 2 kez hafif sallanma (rotate(-10deg, 10deg)) keyframe'i ekle; prefers-reduced-motion ile kapat. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: unread bell motion, reduced-motion aware

## 010

**İstek:** src/components/app/NotificationCenter.tsx — Bildirim listesinde tekil okundu işaretlemede satırın arka planını 250ms içinde vurgu renginden nötr karta sönümle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: read fade before opening

## 011

**İstek:** src/components/app/QuickAdd.tsx — Hızlı Ekle (+) FAB butonuna tıklandığında ikonu 45 derece döndürüp menü öğelerini alttan yukarı yaylı (cubic-bezier(.16,1.2,.3,1)) 35ms aralıkla aç. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Partial: FAB rotates and menu items animate; stagger timing shared

## 012

**İstek:** src/components/app/QuickAdd.tsx — QuickAdd menüsü açıkken arka planı tıklanabilir rgba(0,0,0,0.45) blur perde ile kapat ve ESC/Android geri tuşunda ters animasyonla topla. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: blurred backdrop, backdrop close, Escape

## 013

**İstek:** src/components/app/forms/FormDrawer.tsx — Vaul drawer sürükle-bırak kapanışında tutamaç (drag handle) çubuğunun genişliğini sürükleme hızına göre 36px'den 52px'e esnet. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Not applicable: FormDrawer is a centered modal/page form, not a Vaul draggable drawer

## 014

**İstek:** src/components/app/forms/FormDrawer.tsx — FormDrawer içindeki uzun formlarda alt kaydet buton barını klavye açıldığında (@capacitor/keyboard) yumuşak transform ile klavye üstüne sabitle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: modal uses a dynamic viewport height and flex-pinned action footer above the keyboard

## 015

**İstek:** src/components/app/AppLoadingState.tsx — Genel spinner yerine her rota yapısına uygun (kart + liste + KPI) 3 farklı skeleton şablonu ekle ve shimmer dalgasını çapraz 15deg açıyla akıt. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: route-specific KPI/list/form skeletons

## 016

**İstek:** src/components/app/RouteButtons.tsx — Geri dön ve hızlı rota butonlarına dokunuşta active:scale-95 ve sol ok ikonuna -2px sola kayma mikro etkileşimi ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: touch press and arrow shift

## 017

**İstek:** src/components/app/InstallButton.tsx — PWA/Uygulama kurulum banner'ına dikkat çekici ama yormayan 4 saniyede bir geçen ince ışık yansıması (shine-sweep) ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: reduced-motion-aware install shine

## 018

**İstek:** src/components/app/PwaUpdateButton.tsx — Yeni sürüm hazır rozetine küçük dönen yenileme ikonu ve nabız (pulse) halkası ekle; tıklanınca spinner'a dönüştür. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: updating spinner and update notice motion

## 019

**İstek:** src/components/app/MessageSheet.tsx — Mesaj şablonu seçildiğinde önizleme balonunu scale(0.98) -> 1 ile vurgula ve kopyalandı geri bildirimini buton içinde tik ikonuna dönüştür (morph). Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: message preview animates and copy button morphs to success

## 020

**İstek:** src/components/app/LocationButton.tsx — Konum alınırken pin ikonunu yukarı-aşağı zıplat (bounce-pin) ve konum bulunduğunda etrafında 1 kez genişleyip sönen radar halkası çiz. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Partial: success icon animates; no radar ring

## 021

**İstek:** src/styles.css — Tüm kartlar (border.bg-card) için dokunmatik cihazlarda :active anında scale(0.988) ve brightness(0.97) tepkisi tanımla; masaüstünde :hover koru. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: touch card press response

## 022

**İstek:** src/styles.css — Tablo ve uzun listelerde üst-alt kenarlara scroll durumuna göre beliren mask-image yumuşak fade kenarlığı ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Partial: modal scroll shadows; table edge masks remain

## 023

**İstek:** src/styles.css — Radix Dialog ve AlertDialog açılış/kapanışlarına data-[state=open] ve data-[state=closed] için 180ms blur+scale animasyonu tanımla. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Verified: Radix scale/fade, blur overlay added

## 024

**İstek:** src/styles.css — Input ve Select odaklanmalarında kenarlık rengi geçişine ek olarak 2px dış halka (ring) için 150ms ease-out büyüme animasyonu ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: 150ms focus-ring transition

## 025

**İstek:** src/styles.css — Toast (sonner) bildirimlerinin sağdan/alttan girişine hafif yaylı (cubic-bezier(.22,1.15,.36,1)) ivme ve ilerleme çubuğu ince çizgisi ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Verified: Sonner spring entrance and success check; no progress strip

## 026

**İstek:** src/styles.css — Karanlık ve aydınlık tema geçişinde tüm CSS değişkenlerine (--background, --card, --border) 280ms senkron renk geçişi uygula. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Partial: key surfaces transition with reduced-motion handling

## 027

**İstek:** src/styles.css — Boş durum (Empty State) illüstrasyon kapsayıcıları için hafif 6 saniyelik dikey yüzme (float-subtle) ve arka plan nokta ızgarası ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: subtle empty-state icon float

## 028

**İstek:** src/styles.css — Sayfa içi sekmelerde (Tabs) aktif sekme alt çizgisini transition: left, width 220ms ile kaydırarak sekme değiştirmeyi akışkan yap. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Partial: active tab underline animates locally

## 029

**İstek:** src/styles.css — Büyük para/tutar göstergelerine font-variant-numeric: tabular-nums zorunluluğu getirerek AnimatedNumber değişiminde yatay titremeyi sıfırla. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Verified: tabular numerals already used

## 030

**İstek:** src/styles.css — Yüksek kontrast ve prefers-reduced-motion: reduce modunda tüm dekoratif parıltıları ve translate3d hareketlerini otomatik devre dışı bırak. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Verified: reduced-motion/high-contrast overrides

## 031

**İstek:** src/routes/_authenticated/panel.tsx — KPI özet kartlarında değer artışı/azalışı olduğunda yüzde rozetini yeşil/kırmızı kısa parlama (flash-delta) ile 600ms vurgula. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** No up/down delta badge exists in KPI design; underlying finance values and totals are rendered

## 032

**İstek:** src/routes/_authenticated/panel.tsx — Dashboard grafik kartlarında (recharts) veri ilk yüklendiğinde çubuk ve alan grafiklerine soldan sağa 650ms çizim animasyonu uygula. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Verified: Recharts initial chart animation is active

## 033

**İstek:** src/routes/_authenticated/panel.tsx — Günlük özet welcome kartındaki hava/selamlama rozetine saat dilimine göre (sabah/akşam) yumuşak renk gradyan geçişi ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** İncelenecek

## 034

**İstek:** src/routes/_authenticated/panel.tsx — Hızlı erişim kısayol ızgarasında kart sıralaması veya görünürlük değiştiğinde CSS Grid transition ile akıcı yeniden konumlanma sağla. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** İncelenecek

## 035

**İstek:** src/routes/_authenticated/panel.tsx — Yaklaşan ödemeler/randevular şeridinde acil (bugün) olan öğenin sol kenar şeridine 3px kalınlığında hafif nefes alan amber vurgu ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: today job cards have a subtle amber side rail and reduced-motion override

## 036

**İstek:** src/routes/_authenticated/panel.tsx — Aylık hedef ilerleme çubuğu %100'e ulaştığında çubuk ucunda tek seferlik altın konfeti/parıltı kıvılcımı patlat. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: completed monthly goals emit a one-time reduced-motion-aware sparkle

## 037

**İstek:** src/routes/_authenticated/panel.tsx — Paneldeki kompakt/geniş görünüm geçiş butonuna basıldığında kart yüksekliklerini grid-template-rows: 0fr -> 1fr ile akıcı katla. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** İncelenecek

## 038

**İstek:** src/components/app/AiOrbitalHub.tsx — Yapay zeka dinleme/düşünme modundayken merkez küre çevresindeki halkaların dönüş hızını ve glow yoğunluğunu duruma göre (idle/thinking/speaking) yumuşakça değiştir. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** İncelenecek

## 039

**İstek:** src/components/app/AiOrbitalHub.tsx — Sesli komut aktifken AiOrbitalHub etrafında mikrofon ses şiddetine senkron 4 eşmerkezli dalga halkası animasyonu ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** İncelenecek

## 040

**İstek:** src/routes/_authenticated/yapay-zeka.tsx — AI sohbet mesaj balonları geldiğinde kullanıcı mesajını sağdan, asistan yanıtını soldan 180ms slide-in + opacity ile getir. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: user and assistant chat bubbles enter from opposite sides

## 041

**İstek:** src/routes/_authenticated/yapay-zeka.tsx — Asistan yanıt üretirken klasik üç nokta yerine dalgalı 3 çubuklu (equalizer) yazıyor göstergesi ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: three-bar equalizer while records are being checked

## 042

**İstek:** src/routes/_authenticated/yapay-zeka.tsx — Hazır prompt öneri çiplerini yatay kaydırmalı yap ve her birine hover/dokunuşta ince aurora kenarlık parlaması ver. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: prompt chip aurora hover and responsive wrapping

## 043

**İstek:** src/routes/_authenticated/yapay-zeka.tsx — AI tarafından oluşturulan finansal özet kartlarının içine kopyala/uygula aksiyon butonlarını yumuşak fade-in ile yerleştir. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: chat action buttons fade in after assistant response

## 044

**İstek:** src/components/app/VoiceCommandButton.tsx — Sesli komut butonuna basılı tutulduğunda buton çevresinde kırmızı-turuncu kayıt halkası genişlet ve iptal için sola kaydır ipucunu animasyonla göster. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** İncelenecek

## 045

**İstek:** src/components/app/VoiceNoteButton.tsx — Sesli not kaydederken canlı süre sayacının yanına yanıp sönen kayıt noktası ve 5 çubuklu mini ses dalgası ekle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: active voice-to-text capture shows elapsed listening time and a five-bar motion-safe waveform

## 046

**İstek:** src/components/app/MaintenanceAlerts.tsx — Bakım/vade uyarı banner'ında birden fazla uyarı varsa aralarında 5 saniyede bir yukarı kayarak dönen ticker animasyonu uygula. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Not applicable: all active equipment warnings are displayed together so important safety notices are never hidden by a ticker

## 047

**İstek:** src/components/app/MaintenanceAlerts.tsx — Uyarı kapatıldığında (dismiss) yüksekliği 200ms içinde 0pxe daraltarak alttaki içeriğin zıplamasını önle. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Not applicable: maintenance warnings are not dismissible and have no dismiss action

## 048

**İstek:** src/components/app/PlanUpgradeCTA.tsx — Pro yükseltme kartının kenarlığına yavaş dönen konik gradyan (conic-gradient) çerçeve ışıltısı ekle (GPU dostu opacity + transform). Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: 12-second conic-gradient border animation respects reduced-motion and app animation opt-out

## 049

**İstek:** src/components/app/PlanUpgradeCTA.tsx — PlanUpgradeCTA içindeki fiyat etiketinde aylık/yıllık geçişte rakamı yukarı-aşağı slot makinesi gibi kaydırarak değiştir. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Not applicable: PlanUpgradeCTA is a plan link with no price label; live prices and plan switching exist on the Premium page

## 050

**İstek:** src/routes/_authenticated/panel.tsx — Son işlemler listesinde yeni bir kayıt QuickAdd ile eklendiğinde en üstteki yeni satırı 1.2 saniye hafif yeşil tint ile vurgula. Yalnızca ilgili bileşeni güncelle, mevcut iş mantığını ve prefers-reduced-motion desteğini bozma.

**Durum:** Implemented: newly arriving first activity row receives a 1.2s green tint; reduced-motion disables the animation

SON: 50
