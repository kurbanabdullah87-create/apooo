# Android (Google Play)

Bu proje Google Play için Trusted Web Activity olarak tanımlıdır; uygulama `sahav2full.vercel.app` PWA'sını tam ekran açar.

1. Android SDK ve uyumlu JDK kurulu bir makinede `android` klasörüne gir.
2. `npx --yes @bubblewrap/cli@1.27.0 update --skipVersionUpgrade` ile Android projesini üret.
3. `npx --yes @bubblewrap/cli@1.27.0 build` ile imzalı APK ve Play'e yüklenebilir AAB üret.
4. İlk imzalama sırasında oluşturulan anahtar dosyasını ve parolalarını güvenli yedekle; dosyayı depoya ekleme.
5. Play Console'daki **Uygulama imzalama** SHA-256 parmak izini `twa-manifest.json` içindeki `fingerprints` alanına ekle. `assetlinks.json` bu değerle üretilip siteye dağıtılmadan TWA alan adı doğrulanmaz.

Paket kimliği `com.sahav2full.mobile` olarak ayrılmıştır. Play Console'da ilk kayıt öncesinde değiştirilebilir; yayınlandıktan sonra değiştirilemez.
