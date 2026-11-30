# Android Studio / Google Play

- Uygulama kimliği: `com.sahav2.app` · ad: `Yevmiyelerim` · API 24–36.
- `npm run android:sync`: web üretimini alır, Capacitor web kaynaklarını ve yerel eklentileri eşitler.
- `npm run android:open`: Android Studio projesini açar.
- `npm run android:aab`: imzalı release AAB üretir (`android/app/build/outputs/bundle/release/app-release.aab`).
- Google Play Console'da `saha_pro_aylik` ve `saha_pro_yillik` aboneliklerini ve temel planlarını oluştur; Google Play Developer API erişimi olan hizmet hesabı anahtarını Supabase `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` sırrına ekle.
- Supabase `verify-google-play-purchase` Edge Function'ı ayrıca deploy edilmiş olmalı. Satın alma, sunucu doğrulaması tamamlanmadan Premium açmaz.
- Release anahtarını ve parolalarını depoya koyma. Play App Signing SHA-256 ve mağaza kaydı Play Console'da tamamlanır.

Çevrimdışı çalışma, uygulama en az bir kez internetle açılıp Service Worker ve kullanıcı önbelleği kurulduktan sonra mevcut son kayıtları kapsar; ilk kurulum ve çevrimiçi eşitleme internet ister.
