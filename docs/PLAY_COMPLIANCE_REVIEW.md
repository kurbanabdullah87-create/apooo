# Google Play denetimi

| Dosya | Sorun | Çözüm | Test / sınır |
|---|---|---|---|
| `supabase/migrations/20261223201208_disable_legacy_premium_transfers.sql` | Eski havale RPC yetkileri | Tabloları koruyarak RPC ve istemci erişimini kapatır; migration runner'a eklendi | Canlı SQL yetkisi yok; uygulandığı doğrulanamadı |
| `src/routes/hesap-sil.tsx` | Girişsiz talep yoktu | Kayıtlı e-postadan talep bağlantısı | E-posta teslimi ve gerçek hesap silme uçtan uca doğrulanamadı |
| `src/routes/gizlilik.tsx`, `src/config/app.ts` | İletişim ve veri kapsamı | `VITE_SUPPORT_EMAIL` yapılandırması ve kapsam açıklaması | Kurumsal adres işletmeci tarafından tanımlanmalı |
| `vercel.json` | Alternatif URL'ler | Üç alternatif için 301 | Canlı yönlendirme deploy sonrasında kontrol edilmeli |
| `src/lib/section-usage.ts` | URL'de kayıt kimliği bulunabilir | Yalnız bölüm ve süre saklanır | Birim testi mevcut |
| `src/routes/_authenticated/yapay-zeka.tsx` | Eksik uyarı | Finans, hukuk, vergi ve sağlık uyarısı | Tür ve birim kontrolleri |
| `src/routes/_authenticated/borc.tsx`, `premium.tsx` | Finans hizmeti açıklaması | Kayıt takibi ve hizmet sınırı | Tür kontrolleri |
| `scripts/play-preflight.mjs`, `PLAY_CHECKLIST.md` | Sürüm ve izin kontrolü | Gradle sürümü, izinler, eski RPC çağrıları ve public sayfalar kontrol edilir | Ön kontrol başarılı |

## Elle doğrulanacaklar

- Play Console Data safety: gerçek üretim veri akışları, sağlayıcılar, paylaşım istisnaları, silme ve saklama süreleri. Ayrıntılar `PLAY_CHECKLIST.md` içinde.
- Financial features: yalnız kayıt/takip; gerçek kredi, banka veya para transferi hizmeti sunulmadığını üretimle karşılaştırın.
- App content: reklam SDK'sı ve reklam beyanı, gerçek hedef yaş, AI içeriği ve izin gerekçeleri. 18+ beyanını hedef kitle değerlendirmesine göre doğrulayın.
- Gizlilik: `https://sahav2full.vercel.app/gizlilik`; hesap silme: `https://sahav2full.vercel.app/hesap-sil`.
- Abonelik: Play ürünleri, deneme uygunluğu, fiyat, dönem ve iptal koşulları. Test hesabını ve erişim adımlarını Play Console'a girin.
- Kapalı test gereksinimi hesap türüne ve Play Console durumuna bağlıdır; güncel gereksinimi konsoldan kontrol edin.
- AAB imzası, 16 KB hizalama, Android 8–16 cihaz testleri, bildirimlerin kapalı uygulamada çalışması ve native güvenlik davranışı doğrulanamadı. Bu web çalışmasında Android dosyaları değiştirilmedi.
- Kullanıcı içeriği paylaşımının süre/iptal ve bildirim mekanizması doğrulanamadı; ilgili dağıtım akışı ayrıca incelenmeli.
- Hesap silme fonksiyonu Storage temizliği ve Auth silmesini çağırıyor; tüm ilişkili kayıtların cascade davranışı ve gerçek silme işlemi doğrulanamadı.
- Google Play Console beyanlarına erişilmedi. Google Play onayı garanti edilemez.
