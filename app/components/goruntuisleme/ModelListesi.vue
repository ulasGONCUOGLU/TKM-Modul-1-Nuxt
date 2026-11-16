<script setup lang="ts">
import type { ExportJob, ModelClasses, ModelInfo } from '~/types/goruntu'

const props = defineProps<{ locked?: boolean }>()
const emit = defineEmits<{ (e: 'changed'): void }>()

const api = useGoruntuApi()
const models = ref<ModelInfo[]>([])
const pathRegister = ref(true)
const hata = ref('')
const bilgi = ref('')
const oran = ref(0)
const yukleniyor = ref(false)
const yol = ref('')
const yeniAd = ref('')          // yüklenecek modelin adı (zorunlu)
const yolAd = ref('')           // yolla kaydedilecek modelin adı (isteğe bağlı)
const duzenlenen = ref<string | null>(null)
const duzenAd = ref('')
const dosyaInput = ref<HTMLInputElement | null>(null)

const acik = ref<string | null>(null)
const cls = ref<ModelClasses | null>(null)
const secili = ref<string[]>([])
const clsYukleniyor = ref(false)

const job = ref<ExportJob>({ state: 'idle' })
let zamanlayici: ReturnType<typeof setInterval> | null = null
const donusuyor = computed(() => job.value.state === 'running')

async function jobYenile() {
  try {
    const onceki = job.value.state
    job.value = await api.donusumDurumu()
    if (onceki === 'running' && job.value.state !== 'running') { await yenile(); emit('changed') }
    if (job.value.state === 'running' && !zamanlayici) zamanlayici = setInterval(jobYenile, 2000)
    if (job.value.state !== 'running' && zamanlayici) { clearInterval(zamanlayici); zamanlayici = null }
  } catch { /* sessiz */ }
}

async function donustur(m: ModelInfo) {
  hata.value = ''; bilgi.value = ''
  try {
    job.value = await api.modelDonustur(m.id, 'openvino')
    if (!zamanlayici) zamanlayici = setInterval(jobYenile, 2000)
  } catch (e) { hata.value = (e as Error).message }
}

const mb = (b: number) => (b / 1048576).toFixed(1) + ' MB'

async function yenile() {
  try {
    const r = await api.modeller()
    models.value = r.models
    pathRegister.value = r.path_register_enabled
    hata.value = ''
  } catch (e) { hata.value = (e as Error).message }
}

async function calis<T>(fn: () => Promise<T>, ok = '') {
  hata.value = ''; bilgi.value = ''
  try { await fn(); bilgi.value = ok; await yenile(); emit('changed') } catch (e) { hata.value = (e as Error).message }
}

async function dosyaSecildi(ev: Event) {
  const f = (ev.target as HTMLInputElement).files?.[0]
  ;(ev.target as HTMLInputElement).value = ''
  if (!f) return
  yukleniyor.value = true; oran.value = 0
  const ad = yeniAd.value.trim()
  await calis(async () => { await api.modelYukle(f, ad, o => (oran.value = o)).promise; yeniAd.value = '' }, `“${ad}” yüklendi.`)
  yukleniyor.value = false
}

const aktifYap = (m: ModelInfo) => calis(() => api.modelAktif(m.id), `Aktif model: ${m.name}`)
const yolKaydet = () => calis(async () => { await api.modelKaydet(yol.value.trim(), yolAd.value.trim()); yol.value = ''; yolAd.value = '' }, 'Yol kaydedildi.')

function adDuzenle(m: ModelInfo) { duzenlenen.value = m.id; duzenAd.value = m.name }
async function adKaydet(m: ModelInfo) {
  const ad = duzenAd.value.trim()
  if (ad === m.name) { duzenlenen.value = null; return }
  await calis(() => api.modelAdi(m.id, ad), ad ? 'Ad değiştirildi.' : 'Özel ad kaldırıldı.')
  if (!hata.value) duzenlenen.value = null
}
const kaydiSil = (m: ModelInfo) => calis(() => api.modelKaydiSil(m.id), 'Kayıt silindi (dosya silinmedi).')

async function siniflar(m: ModelInfo) {
  if (acik.value === m.id) { acik.value = null; return }
  acik.value = m.id; cls.value = null; hata.value = ''
  clsYukleniyor.value = true
  try {
    cls.value = await api.modelSiniflari(m.id)
    secili.value = [...cls.value.selected]
  } catch (e) { hata.value = (e as Error).message; acik.value = null } finally { clsYukleniyor.value = false }
}

function degistir(n: string) {
  secili.value = secili.value.includes(n) ? secili.value.filter(x => x !== n) : [...secili.value, n]
}

async function siniflariKaydet(m: ModelInfo, varsayilan = false) {
  await calis(() => api.modelSiniflariKaydet(m.id, varsayilan ? [] : secili.value), 'Sayılacak sınıflar kaydedildi.')
  if (acik.value === m.id) { acik.value = null; await siniflar(m) }
}

onMounted(() => { yenile(); jobYenile() })
onBeforeUnmount(() => { if (zamanlayici) clearInterval(zamanlayici) })
</script>

<template>
  <section class="gi-card p-4 flex flex-col gap-4">
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <h2 class="font-headline-md text-headline-md text-on-surface">Modeller</h2>
    </div>
    <p class="font-label-sm text-label-sm text-on-surface-variant">
      Modeller başka bir yerde eğitilir; burada yalnızca içe aktarılır ve seçilir. Dosyaların hepsi <code>best.pt</code> adını
      taşıdığı için yüklerken modele <b>kendi adınızı</b> verin; ad sonradan da değiştirilebilir.
    </p>

    <div class="flex flex-wrap gap-2 items-center">
      <input v-model="yeniAd" maxlength="60" class="gi-input flex-1 min-w-[260px]" placeholder="Model adı (zorunlu) — örn. Araç tespiti v6"
             :disabled="yukleniyor || locked" aria-label="Model adı">
      <button class="gi-btn gi-btn-primary" :disabled="yukleniyor || locked || !yeniAd.trim()"
              :title="yeniAd.trim() ? '' : 'Önce modele bir ad verin'" @click="dosyaInput?.click()">
        <span class="material-symbols-outlined text-[18px]">upload</span> Dosya seç ve yükle (.pt)
      </button>
      <input ref="dosyaInput" type="file" accept=".pt,.onnx,.engine" class="hidden" @change="dosyaSecildi">
    </div>

    <div v-if="yukleniyor" class="h-2 bg-surface-variant rounded overflow-hidden">
      <div class="h-full bg-electric-blue transition-all" :style="{ width: (oran * 100).toFixed(0) + '%' }" />
    </div>

    <div v-if="pathRegister" class="flex flex-wrap gap-2 items-center">
      <input v-model="yol" class="gi-input flex-1 min-w-[260px]" placeholder="Diskteki yol, örn. C:\Modeller\best.pt" :disabled="locked" @keydown.enter="yolKaydet">
      <input v-model="yolAd" maxlength="60" class="gi-input w-56" placeholder="Model adı (isteğe bağlı)" :disabled="locked" @keydown.enter="yolKaydet">
      <button class="gi-btn gi-btn-ghost" :disabled="!yol.trim() || locked" @click="yolKaydet">Yolu kaydet</button>
    </div>

    <div v-if="job.state !== 'idle'" class="p-3 border rounded font-label-sm text-label-sm"
         :class="job.state === 'error' ? 'border-error text-error' : 'border-outline-technical text-on-surface-variant'">
      <b>OpenVINO dönüştürme:</b> {{ job.state === 'running' ? 'sürüyor — ' : '' }}{{ job.message }}
    </div>

    <p v-if="hata" class="text-error font-label-sm text-label-sm">{{ hata }}</p>
    <p v-if="bilgi" class="text-on-surface-variant font-label-sm text-label-sm">{{ bilgi }}</p>
    <p v-if="!models.length" class="font-label-sm text-label-sm text-on-surface-variant">Henüz model yok.</p>

    <ul class="flex flex-col divide-y divide-outline-variant">
      <li v-for="m in models" :key="m.id" class="py-2 flex flex-col gap-2">
        <div class="flex items-center gap-3 flex-wrap">
          <span class="material-symbols-outlined" :class="m.active ? 'text-electric-blue' : 'text-on-surface-variant'">
            {{ m.active ? 'radio_button_checked' : 'radio_button_unchecked' }}
          </span>
          <div class="flex-1 min-w-0">
            <div v-if="duzenlenen === m.id" class="flex items-center gap-2">
              <input v-model="duzenAd" maxlength="60" class="gi-input flex-1" placeholder="Model adı (boş = klasör adı)"
                     aria-label="Yeni ad" @keydown.enter="adKaydet(m)" @keydown.esc="duzenlenen = null">
              <button class="gi-btn gi-btn-primary" @click="adKaydet(m)">Kaydet</button>
              <button class="gi-btn gi-btn-ghost" @click="duzenlenen = null">Vazgeç</button>
            </div>
            <div v-else class="truncate font-data-tabular text-data-tabular font-bold" data-testid="model-adi">{{ m.name }}</div>
            <div class="truncate font-label-sm text-label-sm text-on-surface-variant" :title="m.id">
              {{ m.kind }} · {{ mb(m.size_bytes) }} · {{ m.origin }} · {{ m.id }}
            </div>
          </div>
          <button v-if="duzenlenen !== m.id" class="gi-btn gi-btn-ghost" title="Modelin adını değiştir" @click="adDuzenle(m)">
            <span class="material-symbols-outlined text-[18px]">edit</span> Adı değiştir
          </button>
          <button class="gi-btn gi-btn-ghost" @click="siniflar(m)">Sayılacak sınıflar</button>
          <button v-if="m.kind === 'pt'" class="gi-btn gi-btn-ghost" :disabled="locked || donusuyor"
                  title="CPU'da analizi hızlandırabilir (özellikle Intel işlemcilerde)" @click="donustur(m)">
            OpenVINO'ya dönüştür
          </button>
          <button class="gi-btn gi-btn-ghost" :disabled="m.active || locked" @click="aktifYap(m)">Aktif yap</button>
          <button v-if="m.origin !== 'dosyalar'" class="gi-btn gi-btn-ghost" :disabled="locked" @click="kaydiSil(m)">Kaydı sil</button>
        </div>

        <div v-if="acik === m.id" class="ml-9 p-3 border border-outline-technical rounded flex flex-col gap-2">
          <p v-if="clsYukleniyor" class="font-label-sm text-label-sm text-on-surface-variant">Sınıflar okunuyor…</p>
          <template v-else-if="cls">
            <p v-if="cls.warning" class="font-label-sm text-label-sm text-tertiary">⚠ {{ cls.warning }}</p>
            <div class="flex flex-wrap gap-3">
              <label v-for="n in cls.names" :key="n" class="flex items-center gap-1 font-data-tabular text-data-tabular">
                <input type="checkbox" :checked="secili.includes(n)" :disabled="locked" @change="degistir(n)"> {{ n }}
              </label>
            </div>
            <div class="flex gap-2">
              <button class="gi-btn gi-btn-primary" :disabled="locked || !secili.length" @click="siniflariKaydet(m)">Kaydet</button>
              <button v-if="cls.custom" class="gi-btn gi-btn-ghost" :disabled="locked" @click="siniflariKaydet(m, true)">Varsayılana dön</button>
            </div>
          </template>
        </div>
      </li>
    </ul>
  </section>
</template>
