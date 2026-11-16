# Görüntü İşleme modülü (Nuxt) — değişiklikler

## Faz 1 (önceki)
Analiz / Modeller / Ayarlar sayfaları, `app/components/goruntuisleme/*`, `app/layouts/goruntuisleme.vue`,
`app/composables/useGoruntuApi.ts`, `app/types/goruntu.ts`; `nuxt.config.ts` (bileşen klasörü + `public.goruntuApiBase`),
`.env.example`, ana sayfadaki modül kartı.

## Bu sürüm
* **Analizler sayfası** (`app/pages/goruntuisleme/analizler.vue`) + kenar çubuğunda “Analizler”: kayıtlı analizlerin listesi,
  satıra tıklayınca ayrıntı (sayımlar, model, eşikler, alanlar), silme, sayfalama, kayıtların nerede tutulduğu (Supabase/yerel).
* **Analiz sayfası**: hızlı analizde “Kare atlama” varsayılanı *Otomatik* (≈10 kare/sn), etkin hız gösterilir.
* **Modeller sayfası**: `.pt` modeller için “OpenVINO'ya dönüştür” (arka plan işi, durum gösterilir).

## Bu sürüm — iki ayrı veritabanı, SQL Nuxt'tan çıktı
* **`supabase/` klasörü silindi.** SQL artık ilgili Python projesinde: `Python_YolKapama/sql/kurulum.sql` ve
  `Goruntu_Isleme_API/sql/kurulum.sql`. Nuxt yalnızca arayüzdür.
* **İkinci Supabase bağlantısı** (`server/utils/supabaseGoruntu.ts`, yalnızca sunucuda): `NUXT_GORUNTU_SUPABASE_URL` +
  `NUXT_GORUNTU_SUPABASE_SERVICE_ROLE_KEY`. `nuxt.config.ts` runtimeConfig'e eklendi, `.env.example` güncellendi.
* **Analizler** artık Python API'sinden değil Nuxt sunucu uçlarından gelir: `GET /api/goruntuisleme/analizler`,
  `GET|DELETE /api/goruntuisleme/analizler/:id`. Görüntü İşleme API'si kayıtları yalnızca YAZAR.
* Yol Kapama sayfalarındaki "tablo yok" mesajları yeni SQL yolunu gösterir.

## Model adları
* Modeller sayfası: yüklerken **model adı zorunlu** (hepsi `best.pt` olduğu için karışıyordu), listede ad + ayrıntı satırı,
  **Adı değiştir** düğmesi, yolla kaydederken isteğe bağlı ad. Aktif model adı Analiz sayfasında da görünür.
* Ad Python API'sinde (`gi_settings` → `api.model_labels`) tutulur; dosya yolu (kimlik) değişmez. Kaydedilen analizde
  `model` alanı analiz anındaki **adı** taşır, `settings.model_id` dosya yolunu.

## Analizler boş görünüyorsa (teşhis) ve yükleme sınırı
* RLS'li tablolara anon/publishable anahtarla erişince Supabase hata vermez, **boş liste** döner. Nuxt sunucusu artık
  `NUXT_GORUNTU_SUPABASE_SERVICE_ROLE_KEY` anon/publishable ise açık bir hata verir; Python API de aynı kontrolü yapar.
* Analizler sayfası hangi Supabase adresini okuduğunu gösterir; kayıt sonrası mesaj Python API'nin yazdığı adresi gösterir.
* Video yükleme sınırı varsayılan 16 GB (`GORUNTU_MAX_UPLOAD_MB=16384`).
