# Yevmiyelerim SEO kurulumu

- Ana adres https://workorapp.com/
- Sitemap https://workorapp.com/sitemap.xml
- Robots https://workorapp.com/robots.txt
- www adresi kalıcı olarak ana adrese yönlenir.
- Marka Yevmiyelerim olarak korunur. Sıralama garanti edilmez, tarama günler veya haftalar sürebilir.

## Sorgu ve sayfa
| Sorgu | Sayfa |
| --- | --- |
| Yevmiyelerim | / |
| Usta yevmiye programı | /yevmiye-programi/ |
| Çırak ödeme takibi | /cirak-odeme-takibi/ |
| Esnaf cari takip uygulaması | /cari-takip/ |
| Avans ve maaş takibi | /avans-maas-takibi/ |
| İnşaat yevmiye hesaplama | /yevmiye-hesaplama/ |
| Usta işçi puantaj uygulaması | /rehber/puantaj-tutma/ |
| Gider ve kasa takip programı | /rehber/gider-ve-kasa/ |

## Teknik kurulum
- robots.txt yalnız iç servis yollarını taramaya kapatır. Özel HTML rotaları taranabilir ve HTTP yanıtında noindex alır.
- Robots erişim kontrolü sağlamaz. Oturum ve Supabase RLS koruması bağımsız kalır.
- Vite eklentisi açık sayfaları statik HTML olarak üretir; özel uygulama rotaları indekslenmez.
- Sitemap üretimi scripts/generate-sitemap.mjs ve scripts/public-site-plugin.ts içindedir.
- Google doğrulama etiketi index.html içindedir; VITE_GOOGLE_SITE_VERIFICATION ile güncellenebilir.
- Bing etiketi VITE_BING_SITE_VERIFICATION ile verilir; boşsa yayımlanmaz.
- IndexNow anahtarı b27190a9cc8e6eb785312ef06ecacd23, doğrulama dosyası aynı adlı public/ dosyasıdır.
- Yayından sonra node scripts/indexnow.mjs public/sitemap.xml --submit komutu Bing ve katılımcılara bildirir.
- Bildirim indekslenme garantisi vermez.

## Manuel adımlar
- Search Console URL Denetimi'nde /panel ve /auth için canlı URL testini açın. noindex başlığının görüldüğünü kontrol edin; bu URL'ler için dizine ekleme istemeyin.
1. Yayından sonra sitemap.xml ve robots.txt adreslerini açıp kontrol edin.
2. https://search.google.com/search-console adresinde alan adı mülkünü DNS TXT ile doğrulayın.
3. URL öneki kullanıyorsanız HTML etiketi içeriğini Google değişkenine girip yeniden yayımlayın ve Doğrula'ya basın.
4. Site haritaları bölümünde sitemap.xml gönderin.
5. URL denetimi ile ana sayfa ve içerik sayfaları için dizine ekleme isteyin.
6. https://www.bing.com/webmasters adresinde Google Search Console'dan içe aktarın.
7. Bing'de sitemap gönderin, URL Gönder ile ana sayfayı ekleyin.
8. IndexNow komutunu yayından sonra çalıştırın.
9. Gerçek mağaza, GitHub ve sosyal profillerinizden doğal bağlantılar paylaşın. Ücretli spam bağlantı kullanmayın.
10. Uygun topluluklarda yararlı örnekler paylaşın. İşletme profiliniz varsa web adresini ekleyin.
11. İlk iki hafta Sayfalar, Performans ve Core Web Vitals raporlarını izleyin.
12. Marka aramasını ve site:workorapp.com sonucunu kontrol edin; hatalı URL'leri inceleyin.
