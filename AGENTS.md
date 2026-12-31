# Proje haritası
Yevmiyelerim, saha işleri ve yevmiyeleri takip eden TypeScript, React ve Vite uygulamasıdır.
src/ → Uygulama, rotalar, bileşenler ve birim testleri.
android/ → Capacitor Android projesi.
capacitor-web/ → Capacitor web girdisi (?).
docs/ → Proje belgeleri.
drizzle/ → Veritabanı geçişleri.
e2e/ → Playwright uçtan uca testleri.
public/ → Statik dosyalar ve yazı tipleri.
scripts/ → Geçiş, derleme ve Android komutları.
supabase/ → Fonksiyonlar ve veritabanı geçişleri.
Çalıştırma: npm run dev
Test: npm test
Build: npm run build (önce veritabanı geçişi çalışır).
İlgili test: npm test -- <dosya/klasör>; e2e için npx playwright test <dosya/klasör>.

# Token tasarruf kuralları
- Sadece istenen dosya veya fonksiyona dokun; refactor, yeniden adlandırma ve ek iş yok.
- Tüm repoyu tarama. Önce belirtilen dosyalara bak; en fazla 3 ek dosya oku, nedenini tek cümlede söyle.
- Bağımlılık, build, .git, kilit, log ve büyük veri dosyalarını okuma veya listeleme.
- rg/grep ile ilgili satırları bul; yalnız o aralığı oku. Aynı dosyayı oturumda tekrar okuma.
- Çıktıyı head/tail ile 30 satıra indir veya --quiet kullan; büyük logları bağlama alma.
- Uzun plan yapma; en küçük çalışan değişikliği diff/patch ile uygula.
- İş bitince yalnız ilgili testi bir kez çalıştır; tüm testleri yalnız istenirse çalıştır.
- Belirsizlikte tahmin etme; tek kısa soru sor.
- Başarısız olursan yöntemi tekrarlama; hatayı en fazla 2 satırda özetle ve dur.
- Görev başına en çok 10 araç çağrısı yap; sınıra gelince durumu bildir.
- Yanıt en fazla 5 satır; değişikliği ve dosyayı yaz, kodu tekrarlama.

# Projeye özel
- Supabase incelemesini ilgili tablo, fonksiyon veya politikayla sınırla; tanı sorgularını LIMIT 5 ile çalıştır.
- Android için yerel web paketini kullan; APK değişikliklerinde Android derlemesini doğrula.
- Büyük dosyaları okuma: `public/fonts/DejaVuSans-Bold.ttf`, `public/fonts/DejaVuSans.ttf`.

# Cloudflare üretim yayını
- Yetkilendirilen web değişikliklerini cloudflare-production dalına gönder. GitHub Actions, yevmiyelerim Worker üzerinden https://workorapp.com adresine yayımlar; Actions ve canlı yanıtları doğrula. main eski Vercel sürümüdür.
- Supabase''i yalnız özellik gerektirirse değiştir. Yayın sırlarını repoya yazma.

