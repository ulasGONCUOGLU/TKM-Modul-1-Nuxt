import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Görüntü İşleme modülünün KENDİ Supabase projesi (Yol Kapama'nınkinden ayrı).
// Bu dosya server/ altında olduğu için tarayıcı bundle'ına girmez; service_role anahtarı
// yalnızca sunucuda kalır. Tablolar (gi_analyses, gi_settings) RLS'li ve politikasızdır:
// tarayıcıdaki anon anahtarla erişilemez, bu yüzden okuma/silme buradan yapılır.
// Tablo şeması Python projesindedir: Goruntu_Isleme_API/sql/kurulum.sql
let client: SupabaseClient | null = null

export function useSupabaseGoruntu(): SupabaseClient {
  if (client) return client

  const config = useRuntimeConfig()
  if (!config.goruntuSupabaseUrl || !config.goruntuSupabaseServiceRoleKey) {
    throw createError({
      statusCode: 503,
      statusMessage:
        'Görüntü İşleme veritabanı ayarlı değil: .env dosyasına NUXT_GORUNTU_SUPABASE_URL ve NUXT_GORUNTU_SUPABASE_SERVICE_ROLE_KEY yazın.'
    })
  }

  // Tablolar RLS'li ve politikasızdır: anon/publishable anahtarla okuma HATA vermez, sadece BOŞ döner.
  // Bu yüzden yanlış anahtarı baştan yakalıyoruz.
  const kind = goruntuAnahtarTuru(config.goruntuSupabaseServiceRoleKey)
  if (kind === 'anon' || kind === 'publishable') {
    throw createError({
      statusCode: 503,
      statusMessage:
        'NUXT_GORUNTU_SUPABASE_SERVICE_ROLE_KEY olarak anon/publishable anahtar girilmiş; bu anahtarla kayıtlar boş görünür. ' +
        'Supabase → Project Settings → API bölümündeki service_role (ya da sb_secret_…) anahtarını yazın ve Nuxt\'u yeniden başlatın.'
    })
  }

  client = createClient(config.goruntuSupabaseUrl, config.goruntuSupabaseServiceRoleKey, {
    auth: { persistSession: false }
  })
  return client
}

/** Anahtar türü: 'service_role' | 'secret' | 'anon' | 'publishable' | 'unknown' (anahtarın kendisi asla loglanmaz). */
export function goruntuAnahtarTuru(key: string): string {
  const k = (key || '').trim()
  if (k.startsWith('sb_secret_')) return 'secret'
  if (k.startsWith('sb_publishable_')) return 'publishable'
  try {
    const role = JSON.parse(Buffer.from(k.split('.')[1] ?? '', 'base64url').toString('utf8')).role
    return role === 'service_role' || role === 'anon' ? role : 'unknown'
  } catch {
    return 'unknown'
  }
}

/** Okunan Supabase projesinin adresi (gizli değil): arayüzde "hangi proje" göstermek için. */
export function goruntuHost(): string {
  try {
    return new URL(String(useRuntimeConfig().goruntuSupabaseUrl)).host
  } catch {
    return ''
  }
}

/** Supabase hatasını kullanıcıya gösterilecek Türkçe bir HTTP hatasına çevirir. */
export function goruntuDbHatasi(error: { message: string, code?: string }) {
  const tabloYok = error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache/i.test(error.message)
  return createError({
    statusCode: tabloYok ? 503 : 502,
    statusMessage: tabloYok
      ? 'Tablo bulunamadı: Görüntü İşleme projesindeki sql/kurulum.sql dosyasını Supabase SQL Editor\'de çalıştırın.'
      : `Görüntü İşleme veritabanı hatası: ${error.message}`
  })
}
