# Yevmiyelerim

Yevmiyelerim, saha ekipleri ve ustalar için iş, yevmiye ve para hareketlerini aynı çalışma alanında takip etmeye yarayan bir uygulamadır. Usta kayıtları yönetir; çırak hesabı kendisine açılan bilgileri salt okunur olarak görür.

[Web uygulamasını aç](https://yevmiyelerim.yevmiye-android.workers.dev/)

## Özellikler

- İş ve müşteri kayıtları, randevular ve saha takibi
- Yevmiye, avans ve ödeme takibi
- Cari, gider, kasa ve döviz araçları
- PDF ve tablo çıktıları, çevrimdışı kayıt kuyruğu
- İsteğe bağlı Gemini asistanı ve yönetici bağlantı ayarları

## Yerel geliştirme

Node.js ve npm gerekir. Supabase projenizin URL ve **publishable/anon** anahtarını `.env.example` örneğine göre yerel `.env` dosyasına ekleyin. Sunucu anahtarlarını istemci değişkenlerine yazmayın.

```sh
npm install
npm run dev
```

Vite'ın gösterdiği adresi açın. Test ve kod denetimi için `npm test` ve `npm run lint` kullanın.

## Yapı ve yayın

Arayüz React, TypeScript, Vite ve TanStack Router ile geliştirilir. Veri erişiminde Supabase Auth ve RLS, şema yönetiminde Drizzle ve Supabase migration dosyaları kullanılır. Cloudflare Worker, web varlıklarını ve Supabase ağ geçidini sunar.

`npm run build:cloudflare` Cloudflare çıktısını hazırlar. Veritabanı migration'larını hedef ortamı doğrulamadan çalıştırmayın. Android projesi `android/` altında bulunur.

## Gizlilik ve destek

[Gizlilik](https://yevmiyelerim.yevmiye-android.workers.dev/gizlilik) · [Kullanım şartları](https://yevmiyelerim.yevmiye-android.workers.dev/kullanim-sartlari) · [Hesap silme](https://yevmiyelerim.yevmiye-android.workers.dev/hesap-sil)
