<script setup lang="ts">
import type { Counts, SessionStatus, VideoInfo } from '~/types/goruntu'

definePageMeta({ layout: 'goruntuisleme' })

const api = useGoruntuApi()

const video = ref<VideoInfo | null>(null)
const alanSayisi = ref(0)
const alanBilesen = ref<{ kayitli: boolean, kaydet: () => Promise<void> } | null>(null)
const aktifModel = ref('')
const mod = ref<'live' | 'fast'>('live')
const adim = ref(1)
const session = ref<SessionStatus | null>(null)
const counts = ref<Counts | null>(null)
const hata = ref('')
const mesgul = ref(false)
const kayitAdi = ref('')
const kayitBilgi = ref('')
let es: EventSource | null = null

const aktif = computed(() => !!session.value && ['starting', 'running', 'paused'].includes(session.value.state))
const bitti = computed(() => !!session.value && !aktif.value)
const baslatilabilir = computed(() => !!video.value && alanSayisi.value >= 1 && !!aktifModel.value && !aktif.value)

function kapat() { es?.close(); es = null }

function baglan(s: SessionStatus) {
  kapat()
  session.value = s
  es = api.olaylar(s.id)
  es.addEventListener('status', (ev) => {
    session.value = JSON.parse((ev as MessageEvent).data)
  })
  es.addEventListener('counts', (ev) => {
    counts.value = JSON.parse((ev as MessageEvent).data)
  })
  es.onerror = () => {
    // Bitmiş oturumda sunucu akışı kapatır; tarayıcı yeniden bağlanmaya çalışmasın.
    if (session.value && !['starting', 'running', 'paused'].includes(session.value.state)) kapat()
  }
}

async function modelBilgisi() {
  try { const r = await api.modeller(); aktifModel.value = r.active_name || r.active } catch { aktifModel.value = '' }
}

async function baslat() {
  if (!video.value) return
  hata.value = ''; kayitBilgi.value = ''; counts.value = null
  mesgul.value = true
  try {
    if (alanBilesen.value && !alanBilesen.value.kayitli) await alanBilesen.value.kaydet()
    const s = await api.oturumBaslat(video.value.id, mod.value, mod.value === 'fast' && frameStep.value > 0 ? frameStep.value : null)
    kayitAdi.value = video.value.name.replace(/\.[^.]+$/, '')
    baglan(s)
  } catch (e) { hata.value = (e as Error).message } finally { mesgul.value = false }
}
const frameStep = ref(0)          // 0 = otomatik
const otomatikAdim = computed(() => video.value?.suggested_frame_step ?? 1)
const etkinHiz = computed(() => {
  const fps = video.value?.fps ?? 30
  const adim = frameStep.value > 0 ? frameStep.value : otomatikAdim.value
  return { adim, hiz: fps / adim }
})

async function kontrol(eylem: 'pause' | 'resume' | 'stop') {
  if (!session.value) return
  mesgul.value = true; hata.value = ''
  try { session.value = await api.oturumKontrol(session.value.id, eylem) } catch (e) { hata.value = (e as Error).message } finally { mesgul.value = false }
}

async function kaydet() {
  if (!session.value) return
  hata.value = ''
  try {
    const r = await api.oturumKaydet(session.value.id, kayitAdi.value)
    kayitBilgi.value = `Kaydedildi (kayıt no ${r.record_id}${r.database ? `, veritabanı: ${r.database}` : ''}). Analizler sayfasından görebilirsiniz.`
    session.value = { ...session.value, saved_record_id: r.record_id }
  } catch (e) { hata.value = (e as Error).message }
}

function yeniAnaliz() { kapat(); session.value = null; counts.value = null; kayitBilgi.value = '' }

function videoSec(v: VideoInfo | null) {
  if (v && v.id === video.value?.id) return      // aynı video: alan sayısı sıfırlanmasın
  video.value = v
  alanSayisi.value = 0
}

onMounted(async () => {
  modelBilgisi()
  try {
    const cur = await api.oturumMevcut()
    if (cur.session) {
      counts.value = cur.counts ?? null
      baglan(cur.session)
      mod.value = cur.session.mode
    }
  } catch (e) { hata.value = (e as Error).message }
})
onBeforeUnmount(kapat)

const toplam = computed(() => Object.values(counts.value?.totals ?? {}).reduce((a, b) => a + b, 0))
</script>

<template>
  <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
    <AppHeader title="Görüntü İşleme" />
    <main class="flex-1 overflow-y-auto p-margin-canvas">
      <div class="max-w-max-content-width mx-auto flex flex-col gap-margin-canvas">
        <h1 class="font-display text-display text-on-surface">Analiz</h1>
        <p v-if="hata" class="text-error font-label-sm text-label-sm">{{ hata }}</p>

        <!-- Oturum yokken: hazırlık -->
        <template v-if="!session">
          <VideoYukle :selected-id="video?.id ?? null" @select="videoSec" />
          <AlanCizici v-if="video" :key="video.id" ref="alanBilesen" :video="video" @update:count="alanSayisi = $event" />

          <section v-if="video" class="gi-card p-4 flex flex-col gap-3">
            <h2 class="font-headline-md text-headline-md text-on-surface">3. Analiz</h2>
            <div class="font-label-sm text-label-sm text-on-surface-variant">
              Aktif model:
              <span v-if="aktifModel" class="text-on-surface font-data-tabular">{{ aktifModel }}</span>
              <NuxtLink v-else to="/goruntuisleme/modeller" class="text-electric-blue underline">Model seçin</NuxtLink>
              <NuxtLink v-if="aktifModel" to="/goruntuisleme/modeller" class="ml-2 text-electric-blue underline">değiştir / sınıfları seç</NuxtLink>
            </div>
            <div class="flex flex-wrap gap-4">
              <label class="flex items-start gap-2 cursor-pointer">
                <input v-model="mod" type="radio" value="live" class="mt-1">
                <span><b>İzleyerek</b><br><span class="font-label-sm text-label-sm text-on-surface-variant">Video oynar, kutular ve sayımlar canlı görünür.</span></span>
              </label>
              <label class="flex items-start gap-2 cursor-pointer">
                <input v-model="mod" type="radio" value="fast" class="mt-1">
                <span><b>Hızlı analiz</b><br><span class="font-label-sm text-label-sm text-on-surface-variant">Görüntü gösterilmez; ilerleme çubuğu, sonunda sonuç tablosu.</span></span>
              </label>
              <label v-if="mod === 'fast'" class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
                Kare atlama (hız)
                <select v-model.number="frameStep" class="gi-input">
                  <option :value="0">Otomatik — her {{ otomatikAdim }}. kare (önerilen)</option>
                  <option :value="1">Her kare (en doğru, en yavaş)</option>
                  <option :value="2">Her 2. kare</option>
                  <option :value="3">Her 3. kare</option>
                  <option :value="5">Her 5. kare (çok hızlı)</option>
                </select>
                <span>Saniyede ≈ {{ etkinHiz.hiz.toFixed(0) }} kare analiz edilir. Alanlar çok küçük ya da araçlar çok hızlıysa adımı düşürün.</span>
              </label>
            </div>
            <p v-if="mod === 'fast'" class="font-label-sm text-label-sm text-on-surface-variant">
              İpucu: Modeller sayfasından modeli “OpenVINO'ya dönüştür” ile CPU'da daha hızlı çalıştırabilirsiniz.
            </p>
            <div class="flex items-center gap-3">
              <button class="gi-btn gi-btn-primary" :disabled="!baslatilabilir || mesgul" @click="baslat">
                <span class="material-symbols-outlined text-[18px]">play_arrow</span> Başlat
              </button>
              <span v-if="!alanSayisi" class="font-label-sm text-label-sm text-tertiary">Önce en az 1 alan çizin.</span>
              <span v-else-if="!aktifModel" class="font-label-sm text-label-sm text-tertiary">Önce bir model seçin.</span>
            </div>
          </section>
        </template>

        <!-- Oturum var -->
        <template v-else>
          <OturumKontrol :session="session" :busy="mesgul" @pause="kontrol('pause')" @resume="kontrol('resume')" @stop="kontrol('stop')" />

          <section v-if="session.mode === 'live'" class="gi-card p-2">
            <img :src="api.akisUrl(session.id)" alt="Canlı analiz görüntüsü" class="w-full max-h-[70vh] object-contain bg-black rounded">
          </section>
          <section v-else-if="aktif" class="gi-card p-6 text-center font-label-sm text-label-sm text-on-surface-variant">
            Hızlı analiz sürüyor… Şu ana kadar {{ toplam }} araç geçişi sayıldı. Bu sayfayı kapatabilirsiniz; analiz sunucuda devam eder.
          </section>

          <SayimPaneli :counts="counts" />

          <section v-if="bitti" class="gi-card p-4 flex flex-col gap-3">
            <h2 class="font-headline-md text-headline-md text-on-surface">Sonuç</h2>
            <div v-if="session.saved_record_id == null" class="flex flex-wrap gap-2 items-center">
              <input v-model="kayitAdi" class="gi-input w-72" placeholder="Kayıt adı">
              <button class="gi-btn gi-btn-primary" :disabled="!kayitAdi.trim() || !toplam" @click="kaydet">
                <span class="material-symbols-outlined text-[18px]">save</span> Veritabanına kaydet
              </button>
            </div>
            <p v-if="kayitBilgi || session.saved_record_id != null" class="font-label-sm text-label-sm text-on-surface-variant">
              {{ kayitBilgi || `Bu analiz kaydedildi (kayıt no ${session.saved_record_id}).` }}
            </p>
            <div><button class="gi-btn gi-btn-ghost" @click="yeniAnaliz">Yeni analiz</button></div>
          </section>
        </template>
      </div>
    </main>
  </div>
</template>
