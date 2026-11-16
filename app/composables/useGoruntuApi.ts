import type {
  AnalysisRecord, AnalysisSummary, AreaPoly, AreasResponse, Counts, ExportJob, StorageInfo, ModelClasses, ModelsResponse, SessionStatus,
  SettingsResponse, TemplateInfo, VideoInfo
} from '~/types/goruntu'

/**
 * Görüntü İşleme API'sine (FastAPI) tek erişim noktası.
 * Adres runtimeConfig.public.goruntuApiBase'ten gelir (NUXT_PUBLIC_GORUNTU_API_BASE);
 * kodun hiçbir yerinde sabit adres yoktur.
 */
export class ApiHata extends Error {
  constructor(message: string, public status = 0) {
    super(message)
  }
}

function hataMesaji(e: unknown): ApiHata {
  const err = e as { status?: number, statusCode?: number, data?: { detail?: unknown } }
  const status = err.status ?? err.statusCode ?? 0
  const d = err.data?.detail
  if (typeof d === 'string') return new ApiHata(d, status)
  if (Array.isArray(d)) {
    // FastAPI doğrulama hatası: [{msg, loc}, ...]
    const m = d.map((x: { msg?: string }) => x.msg).filter(Boolean).join('; ')
    return new ApiHata(m || 'Geçersiz istek.', status)
  }
  if (!status) {
    return new ApiHata('Görüntü İşleme API\'sine bağlanılamadı. API çalışıyor mu? (python app.py)', 0)
  }
  return new ApiHata(`Beklenmeyen hata (${status}).`, status)
}

export function useGoruntuApi() {
  const base = String(useRuntimeConfig().public.goruntuApiBase || '').replace(/\/+$/, '')

  async function istek<T>(path: string, opts: Record<string, unknown> = {}): Promise<T> {
    try {
      return await $fetch<T>(path, { baseURL: base, ...opts })
    } catch (e) {
      throw hataMesaji(e)
    }
  }

  /** Nuxt'un kendi sunucu uçları (aynı kaynak; adres sabiti yok). */
  async function nuxtIstek<T>(path: string, opts: Record<string, unknown> = {}): Promise<T> {
    try {
      return await $fetch<T>(path, opts)
    } catch (e) {
      const err = e as { status?: number, statusCode?: number, data?: { statusMessage?: string, message?: string }, statusMessage?: string }
      const status = err.status ?? err.statusCode ?? 0
      throw new ApiHata(err.data?.statusMessage || err.data?.message || err.statusMessage || `Beklenmeyen hata (${status}).`, status)
    }
  }

  /** Büyük dosyayı belleğe almadan ham gövde olarak yükler; ilerlemeyi bildirir. */
  function yukle<T>(path: string, file: File, onProgress?: (oran: number) => void) {
    const xhr = new XMLHttpRequest()
    const promise = new Promise<T>((resolve, reject) => {
      xhr.open('POST', `${base}${path}`)
      xhr.setRequestHeader('Content-Type', 'application/octet-stream')
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) onProgress(ev.loaded / ev.total)
      }
      xhr.onload = () => {
        let body: unknown = null
        try { body = JSON.parse(xhr.responseText) } catch { /* boş gövde */ }
        if (xhr.status >= 200 && xhr.status < 300) return resolve(body as T)
        reject(hataMesaji({ status: xhr.status, data: body }))
      }
      xhr.onerror = () => reject(hataMesaji({}))
      xhr.onabort = () => reject(new ApiHata('Yükleme iptal edildi.', 0))
      xhr.send(file)
    })
    return { promise, iptal: () => xhr.abort() }
  }

  const q = encodeURIComponent

  return {
    base,
    istek,
    yukle,

    // genel
    health: () => istek<{ status: string, ultralytics: boolean, version: string, path_register_enabled: boolean, storage: StorageInfo }>('/health'),

    // videolar
    videolar: () => istek<{ videos: VideoInfo[] }>('/videos').then(r => r.videos),
    videoSil: (id: string) => istek<void>(`/videos/${id}`, { method: 'DELETE' }),
    videoYukle: (file: File, onProgress?: (o: number) => void) =>
      yukle<VideoInfo>(`/videos?name=${q(file.name)}`, file, onProgress),
    ilkKareUrl: (id: string, nonce = 0) => `${base}/videos/${id}/first-frame?n=${nonce}`,

    // alanlar
    alanlar: (id: string) => istek<AreasResponse>(`/videos/${id}/areas`),
    alanKaydet: (id: string, areas: AreaPoly[], w: number, h: number) =>
      istek<AreasResponse>(`/videos/${id}/areas`, {
        method: 'PUT', body: { areas, frame_width: w, frame_height: h }
      }),
    sablonlar: () => istek<{ templates: TemplateInfo[] }>('/area-templates').then(r => r.templates),
    sablonGetir: (ad: string, w: number, h: number) =>
      istek<AreasResponse>(`/area-templates/${q(ad)}?width=${w}&height=${h}`),
    sablonKaydet: (ad: string, areas: AreaPoly[], w: number, h: number) =>
      istek('/area-templates', { method: 'POST', body: { name: ad, areas, frame_width: w, frame_height: h } }),
    sablonSil: (ad: string) => istek<void>(`/area-templates/${q(ad)}`, { method: 'DELETE' }),

    // modeller
    modeller: () => istek<ModelsResponse>('/models'),
    modelYukle: (file: File, ad: string, onProgress?: (o: number) => void) =>
      yukle<{ id: string, name: string }>(`/models?name=${q(file.name)}&label=${q(ad)}`, file, onProgress),
    modelKaydet: (path: string, ad = '') => istek('/models/register', { method: 'POST', body: { path, name: ad } }),
    modelAdi: (id: string, name: string) => istek<{ id: string, name: string, custom_name: boolean }>('/models/name', { method: 'PUT', body: { id, name } }),
    modelKaydiSil: (id: string) => istek<void>(`/models/register?id=${q(id)}`, { method: 'DELETE' }),
    modelAktif: (id: string) => istek('/models/active', { method: 'PUT', body: { id } }),
    modelSiniflari: (id: string) => istek<ModelClasses>(`/models/classes?id=${q(id)}`),
    modelDonustur: (id: string, format: 'openvino' | 'onnx') =>
      istek<ExportJob>('/models/export', { method: 'POST', body: { id, format } }),
    donusumDurumu: () => istek<ExportJob>('/models/export'),
    modelSiniflariKaydet: (id: string, classes: string[]) =>
      istek(`/models/classes?id=${q(id)}`, { method: 'PUT', body: { classes } }),

    // analiz kayıtları
    // Kayıtlar Python API'sinden değil, Nuxt sunucusundan (kendi Supabase bağlantısıyla) okunur.
    analizler: (limit = 50, offset = 0) =>
      nuxtIstek<{ items: AnalysisSummary[], total: number, host: string }>(`/api/goruntuisleme/analizler?limit=${limit}&offset=${offset}`),
    analizGetir: (id: number) => nuxtIstek<AnalysisRecord>(`/api/goruntuisleme/analizler/${id}`),
    analizSil: (id: number) => nuxtIstek<void>(`/api/goruntuisleme/analizler/${id}`, { method: 'DELETE' }),

    // ayarlar
    ayarlar: () => istek<SettingsResponse>('/settings'),
    ayarKaydet: (patch: Record<string, unknown>) => istek<SettingsResponse>('/settings', { method: 'PUT', body: patch }),

    // oturumlar
    oturumBaslat: (video_id: string, mode: 'live' | 'fast', frame_step: number | null = null) =>
      istek<SessionStatus>('/sessions', { method: 'POST', body: { video_id, mode, frame_step } }),
    oturumMevcut: () => istek<{ session: SessionStatus | null, counts?: Counts }>('/sessions/current'),
    oturumKontrol: (id: string, eylem: 'pause' | 'resume' | 'stop') =>
      istek<SessionStatus>(`/sessions/${id}/${eylem}`, { method: 'POST' }),
    oturumKaydet: (id: string, name: string) =>
      istek<{ record_id: number, database?: string }>(`/sessions/${id}/save`, { method: 'POST', body: { name } }),
    akisUrl: (id: string) => `${base}/sessions/${id}/stream`,
    olaylar: (id: string) => new EventSource(`${base}/sessions/${id}/events`)
  }
}

export type { Counts, SessionStatus }
