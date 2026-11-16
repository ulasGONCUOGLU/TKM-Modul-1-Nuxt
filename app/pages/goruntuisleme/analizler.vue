<script setup lang="ts">
import type { AnalysisRecord, AnalysisSummary } from '~/types/goruntu'

definePageMeta({ layout: 'goruntuisleme' })

const api = useGoruntuApi()
const items = ref<AnalysisSummary[]>([])
const total = ref(0)
const host = ref('')
const yukleniyor = ref(true)
const hata = ref('')
const acikId = ref<number | null>(null)
const detay = ref<AnalysisRecord | null>(null)
const detayYukleniyor = ref(false)
const SAYFA = 50
const sayfa = ref(0)

const tarih = (s: string) => new Date(s).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })
function sure(s: number | null) {
  if (s == null) return '—'
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sn = Math.round(s % 60)
  return h ? `${h} sa ${m} dk` : m ? `${m} dk ${sn} sn` : `${sn} sn`
}
const chips = (m: Record<string, number>) => Object.entries(m ?? {}).map(([k, v]) => `${k}: ${v}`).join(' · ')

async function yukle() {
  yukleniyor.value = true; hata.value = ''
  try {
    const r = await api.analizler(SAYFA, sayfa.value * SAYFA)
    items.value = r.items; total.value = r.total; host.value = r.host
  } catch (e) { hata.value = (e as Error).message } finally { yukleniyor.value = false }
}

async function ac(a: AnalysisSummary) {
  if (acikId.value === a.id) { acikId.value = null; detay.value = null; return }
  acikId.value = a.id; detay.value = null; detayYukleniyor.value = true
  try { detay.value = await api.analizGetir(a.id) } catch (e) { hata.value = (e as Error).message; acikId.value = null } finally { detayYukleniyor.value = false }
}

async function sil(a: AnalysisSummary) {
  if (!confirm(`"${a.name}" kaydı kalıcı olarak silinsin mi?`)) return
  try {
    await api.analizSil(a.id)
    if (acikId.value === a.id) { acikId.value = null; detay.value = null }
    await yukle()
  } catch (e) { hata.value = (e as Error).message }
}

const detaySayim = computed(() => detay.value
  ? { version: 0, transitions: detay.value.transitions, zone_visits: detay.value.zone_visits.map(z => ({ ...z, current: 0 })), totals: detay.value.totals }
  : null)

const sayfaSayisi = computed(() => Math.max(1, Math.ceil(total.value / SAYFA)))
function git(n: number) { sayfa.value = n; acikId.value = null; detay.value = null; yukle() }

onMounted(yukle)
</script>

<template>
  <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
    <AppHeader title="Görüntü İşleme" />
    <main class="flex-1 overflow-y-auto p-margin-canvas">
      <div class="max-w-max-content-width mx-auto flex flex-col gap-margin-canvas">
        <div class="flex items-end justify-between gap-3 flex-wrap">
          <h1 class="font-display text-display text-on-surface">Analizler</h1>
          <div class="flex items-center gap-3">
            <span class="font-label-sm text-label-sm text-on-surface-variant flex items-center gap-1">
              <span class="material-symbols-outlined text-[16px]">cloud</span>
              Kayıtlar: Supabase<template v-if="host"> ({{ host }})</template>
            </span>
            <button class="gi-btn gi-btn-ghost" :disabled="yukleniyor" @click="yukle">
              <span class="material-symbols-outlined text-[18px]">refresh</span> Yenile
            </button>
          </div>
        </div>

        <p v-if="hata" class="text-error font-label-sm text-label-sm">{{ hata }}</p>
        <p v-if="!yukleniyor && !items.length && !hata" class="font-label-sm text-label-sm text-on-surface-variant">
          Henüz kaydedilmiş analiz yok. Analiz sayfasında bir analiz bitirip “Veritabanına kaydet”e basın. Kayıt yapılmasına rağmen burada görünmüyorsa, kayıt sonrası mesajda yazan veritabanı adresi ile yukarıda yazan adres aynı olmalıdır (Python API'nin SUPABASE_URL'i = Nuxt'un NUXT_GORUNTU_SUPABASE_URL'i); Nuxt'u .env değişikliğinden sonra yeniden başlatın.
        </p>

        <section v-if="items.length" class="gi-card overflow-x-auto">
          <table class="w-full text-left">
            <thead>
              <tr class="font-label-sm text-label-sm text-on-surface-variant border-b border-outline-variant">
                <th class="p-3">Tarih</th><th>Kayıt adı</th><th>Video</th><th>Mod</th>
                <th class="text-right">Video süresi</th><th class="text-right">Analiz süresi</th>
                <th class="text-right">Geçiş</th><th class="pl-4">Sınıflar</th><th />
              </tr>
            </thead>
            <tbody>
              <template v-for="a in items" :key="a.id">
                <tr class="border-b border-outline-variant/50 font-data-tabular text-data-tabular cursor-pointer hover:bg-surface-variant"
                    :class="{ 'bg-secondary-container': acikId === a.id }" @click="ac(a)">
                  <td class="p-3 whitespace-nowrap">{{ tarih(a.created_at) }}</td>
                  <td class="font-bold">{{ a.name }}</td>
                  <td class="text-on-surface-variant max-w-[220px] truncate">{{ a.video_name }}</td>
                  <td>{{ a.mode === 'fast' ? 'Hızlı' : 'İzleyerek' }}<template v-if="a.mode === 'fast' && (a.frame_step ?? 1) > 1"> ·1/{{ a.frame_step }}</template></td>
                  <td class="text-right">{{ sure(a.duration_sec) }}</td>
                  <td class="text-right">{{ sure(a.processing_sec) }}</td>
                  <td class="text-right font-bold">{{ a.total_transitions }}</td>
                  <td class="pl-4 text-on-surface-variant">{{ chips(a.totals) }}</td>
                  <td class="pr-3 text-right">
                    <button class="text-on-surface-variant hover:text-error p-1" title="Sil" @click.stop="sil(a)">
                      <span class="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </td>
                </tr>
                <tr v-if="acikId === a.id">
                  <td colspan="9" class="p-4 bg-surface">
                    <p v-if="detayYukleniyor" class="font-label-sm text-label-sm text-on-surface-variant">Yükleniyor…</p>
                    <div v-else-if="detay" class="flex flex-col gap-3">
                      <div class="font-label-sm text-label-sm text-on-surface-variant flex flex-wrap gap-x-6 gap-y-1">
                        <span>Model: <b class="text-on-surface">{{ detay.model || '—' }}</b></span>
                        <span>Çözünürlük: {{ detay.width }}×{{ detay.height }} · {{ detay.source_fps?.toFixed(0) }} fps</span>
                        <span>İşlenen kare: {{ detay.processed_frames }} / {{ detay.frame_count }}</span>
                        <span v-if="detay.settings?.tracker">Takipçi: {{ detay.settings.tracker }} · güven ≥ {{ detay.settings.count_conf }} · imgsz {{ detay.settings.imgsz }}</span>
                        <span v-if="detay.areas?.length">Alanlar: {{ detay.areas.map(x => x.name).join(', ') }}</span>
                      </div>
                      <SayimPaneli :counts="detaySayim" />
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </section>

        <div v-if="sayfaSayisi > 1" class="flex items-center gap-2 justify-center">
          <button class="gi-btn gi-btn-ghost" :disabled="sayfa === 0" @click="git(sayfa - 1)">Önceki</button>
          <span class="font-label-sm text-label-sm text-on-surface-variant">{{ sayfa + 1 }} / {{ sayfaSayisi }} · toplam {{ total }}</span>
          <button class="gi-btn gi-btn-ghost" :disabled="sayfa + 1 >= sayfaSayisi" @click="git(sayfa + 1)">Sonraki</button>
        </div>
      </div>
    </main>
  </div>
</template>
