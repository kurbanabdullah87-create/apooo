# Yevmiyelerim SEO kurulumu

- Ana adres: https://workorapp.com/
- Sitemap: https://workorapp.com/sitemap.xml
- Robots: https://workorapp.com/robots.txt
- www adresi ana adrese kalıcı yönlendirilir.
- Uygulama adı Yevmiyelerim olarak korunur. Arama başlıkları işlevlerini belirtir.
- Google etiketi index.html içindedir. `VITE_GOOGLE_SITE_VERIFICATION` ile değiştirilebilir.
- Bing etiketi için `VITE_BING_SITE_VERIFICATION` tanımlayın. Kod verilmezse yer tutucu yayımlanmaz.
- Mevcut Google kodunun bu mülke ait olduğunu Search Console'da doğrulayın.

## Manuel adımlar
1. Yayından sonra sitemap ve robots adreslerini açıp içeriklerini kontrol edin.
2. https://search.google.com/search-console adresinde alan adı mülkü ekleyip DNS TXT ile doğrulayın.
3. URL öneki kullanıyorsanız HTML etiketinin content değerini Google değişkenine yazıp yeniden yayımlayın ve Doğrula'ya basın.
4. Site haritaları bölümünde `sitemap.xml` gönderin.
5. URL denetimi ile ana sayfa, gizlilik ve rehber için dizine ekleme isteyin.
6. https://www.bing.com/webmasters adresinde Google'dan içe aktarın veya Bing kodunu tanımlayıp doğrulayın.
7. Bing'e sitemap adresini gönderin; ana sayfayı URL Gönder ile ekleyin.
8. GitHub README ve gerçek sosyal profillerden bağlantı verin.
9. Birkaç gün sonra `site:workorapp.com` aramasını ve dizin raporlarını kontrol edin.

Tarama ve sıralama süresi garanti edilemez.
