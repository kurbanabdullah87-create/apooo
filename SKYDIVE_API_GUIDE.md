# Skydive API rehberi

> Taslak: endpoint ve anahtar yönetimi henüz dağıtılmadı veya uçtan uca doğrulanmadı.

## Adres ve yöntem

POST https://diaefnkygcbpbzrtmank.supabase.co/functions/v1/external-ai


## Kimlik doğrulama ve Skydive
Skydive bağlantısında yöntem POST, URL yukarıdaki adres, Authorization alanı `Bearer <WORKOR_API_ANAHTARI>` ve Content-Type `application/json` olmalıdır. Anahtarı gizli alanda saklayın; sağlayıcı anahtarını kullanmayın.
## İstek ve yanıt
```json
{"message":"Durumu özetle","scope":"work","context":{}}
```
Örnek yanıt: `{"answer":"...","model":"gemini-3.8-flash"}`. Hatalar `{"error":"..."}` biçimindedir.

## cURL
```sh
curl -X POST "$API_URL" -H "Authorization: Bearer $WORKOR_API_KEY" -H "Content-Type: application/json" -d '{"message":"Durumu özetle","scope":"work","context":{}}'
```
`API_URL` yukarıdaki adres, `WORKOR_API_KEY` tek sefer gösterilen anahtardır. Değerleri dosyaya veya GitHub'a yazmayın.

## Anahtar oluşturma
Workor'a giriş yapın; Yapay Zeka Merkezi içindeki Harici API anahtarları bölümünden oluşturun. Tam anahtarı yalnızca o anda kopyalayıp güvenli saklayın. Aynı bölümden iptal veya yenileme yapılır; yenileme eski anahtarı geçersiz kılar. Gemini rızası gereklidir.

## Sınırlar
İstek gövdesi en fazla 8192 bayt; mesaj 600 karaktere, model çıktısı 700 tokene sınırlıdır. Kullanıcı başına 12 istek/dakika ve 30 istek/gün; mevcut uygulama içi Gemini kullanımıyla ortak kota. Kapsamlar: work, customers, finance, debt, equipment, attendance.
Bağlam yalnızca izinli sayısal özet alanlarına filtrelenir; endpoint veritabanından otomatik kayıt çekmez. Önce ilgili kayıtların özetini seçin. Sohbet geçmişi gönderilmez; özel önbellek uygulanmaz.

## Sunucu ortamı
Supabase Edge Functions: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY` ve `GEMINI_PAID_TIER_CONFIRMED` (true). İsteğe bağlı: `GEMINI_MODEL`, `GEMINI_INPUT_USD_PER_MILLION`, `GEMINI_OUTPUT_USD_PER_MILLION`. Fiyatlar ayarlanmazsa tahmini maliyet boş kalır. Gizli değerleri yalnızca sunucu ortamında tutun.
