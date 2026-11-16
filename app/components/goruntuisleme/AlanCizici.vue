<script setup lang="ts">
import type { AreaPoly, TemplateInfo, VideoInfo } from '~/types/goruntu'

const props = defineProps<{ video: VideoInfo, disabled?: boolean }>()
const emit = defineEmits<{ (e: 'update:count', n: number): void }>()

const api = useGoruntuApi()
const areas = ref<AreaPoly[]>([])
const draft = ref<[number, number][]>([])
const draftName = ref('')
const kayitli = ref(true)          // sunucudaki ile aynı mı
const hata = ref('')
const bilgi = ref('')
const sablonlar = ref<TemplateInfo[]>([])
const sablonSecili = ref('')
const sablonAdi = ref('')

const img = ref<HTMLImageElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const nonce = ref(0)
const COLORS = ['#22c55e', '#f97316', '#3b82f6', '#ef4444', '#a855f7', '#14b8a6', '#eab308', '#ec4899']

const W = computed(() => props.video.width)
const H = computed(() => props.video.height)

function boyutla() {
  const im = img.value, cv = canvas.value
  if (!im || !cv) return
  cv.width = im.clientWidth
  cv.height = im.clientHeight
  ciz()
}

function ciz() {
  const cv = canvas.value
  if (!cv) return
  const ctx = cv.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, cv.width, cv.height)
  const sx = cv.width / W.value, sy = cv.height / H.value
  const path = (pts: [number, number][], close: boolean) => {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * sx, y * sy) : ctx.moveTo(x * sx, y * sy)))
    if (close) ctx.closePath()
  }
  areas.value.forEach((a, i) => {
    const c = COLORS[i % COLORS.length]!
    path(a.points, true)
    ctx.fillStyle = c + '33'; ctx.fill()
    ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke()
    const [x0, y0] = a.points[0]!
    ctx.font = 'bold 13px Inter, sans-serif'
    ctx.fillStyle = c
    ctx.fillText(a.name, x0 * sx + 4, y0 * sy + 16)
  })
  if (draft.value.length) {
    path(draft.value, false)
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([])
    draft.value.forEach(([x, y]) => {
      ctx.beginPath(); ctx.arc(x * sx, y * sy, 4, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'; ctx.fill()
    })
  }
}

function tikla(ev: MouseEvent) {
  if (props.disabled) return
  const cv = canvas.value
  if (!cv) return
  const r = cv.getBoundingClientRect()
  const x = Math.round(((ev.clientX - r.left) / r.width) * W.value)
  const y = Math.round(((ev.clientY - r.top) / r.height) * H.value)
  draft.value = [...draft.value, [x, y]]
  if (draft.value.length === 3 && !draftName.value) draftName.value = `Alan ${areas.value.length + 1}`
  ciz()
}

function sonNoktayiSil() { draft.value = draft.value.slice(0, -1); ciz() }
function taslakIptal() { draft.value = []; draftName.value = ''; ciz() }

function alanEkle() {
  hata.value = ''
  const ad = draftName.value.trim()
  if (draft.value.length < 3) { hata.value = 'En az 3 nokta gerekli.'; return }
  if (!ad) { hata.value = 'Alan adı yazın.'; return }
  if (areas.value.some(a => a.name.toLowerCase() === ad.toLowerCase())) { hata.value = 'Bu ad zaten kullanılıyor.'; return }
  areas.value = [...areas.value, { name: ad, points: draft.value }]
  draft.value = []; draftName.value = ''
  kayitli.value = false
  ciz(); emit('update:count', areas.value.length)
}

function alanSil(i: number) {
  areas.value = areas.value.filter((_, k) => k !== i)
  kayitli.value = false
  ciz(); emit('update:count', areas.value.length)
}

async function kaydet() {
  hata.value = ''; bilgi.value = ''
  try {
    const r = await api.alanKaydet(props.video.id, areas.value, W.value, H.value)
    areas.value = r.areas
    kayitli.value = true
    bilgi.value = `${r.areas.length} alan kaydedildi.`
    ciz(); emit('update:count', areas.value.length)
  } catch (e) { hata.value = (e as Error).message }
}

async function yukle() {
  hata.value = ''; bilgi.value = ''; draft.value = []
  try {
    const r = await api.alanlar(props.video.id)
    areas.value = r.areas
    kayitli.value = true
    emit('update:count', areas.value.length)
    ciz()
  } catch (e) { hata.value = (e as Error).message }
}

async function sablonlariYenile() {
  try { sablonlar.value = await api.sablonlar() } catch { /* sessiz */ }
}

async function sablonUygula() {
  if (!sablonSecili.value) return
  hata.value = ''
  try {
    const r = await api.sablonGetir(sablonSecili.value, W.value, H.value)
    areas.value = r.areas
    kayitli.value = false
    ciz(); emit('update:count', areas.value.length)
  } catch (e) { hata.value = (e as Error).message }
}

async function sablonKaydet() {
  hata.value = ''; bilgi.value = ''
  if (!sablonAdi.value.trim() || !areas.value.length) { hata.value = 'Şablon adı yazın ve en az bir alan çizin.'; return }
  try {
    await api.sablonKaydet(sablonAdi.value.trim(), areas.value, W.value, H.value)
    bilgi.value = 'Şablon kaydedildi.'
    sablonAdi.value = ''
    await sablonlariYenile()
  } catch (e) { hata.value = (e as Error).message }
}

watch(() => props.video.id, () => { nonce.value++; yukle() }, { immediate: true })
let ro: ResizeObserver | null = null
onMounted(() => {
  sablonlariYenile()
  if (img.value) { ro = new ResizeObserver(boyutla); ro.observe(img.value) }
})
onBeforeUnmount(() => ro?.disconnect())
defineExpose({ kayitli, kaydet })
</script>

<template>
  <section class="gi-card p-4 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <h2 class="font-headline-md text-headline-md text-on-surface">2. Alanlar</h2>
      <span class="font-label-sm text-label-sm" :class="kayitli ? 'text-on-surface-variant' : 'text-tertiary'">
        {{ kayitli ? 'Kaydedildi' : 'Kaydedilmemiş değişiklik var' }}
      </span>
    </div>
    <p class="font-label-sm text-label-sm text-on-surface-variant">
      Görüntü üzerinde tıklayarak bir alanın köşelerini işaretleyin (en az 3), adını yazıp “Alanı ekle”ye basın.
      Araçların bir alandan diğerine geçişi sayılır; en az 1 alan gerekir.
    </p>

    <div class="relative w-full bg-black rounded overflow-hidden select-none" :style="{ aspectRatio: `${W} / ${H}` }">
      <img
        ref="img" :src="api.ilkKareUrl(video.id, nonce)" alt="Videonun ilk karesi"
        class="absolute inset-0 w-full h-full object-fill" draggable="false" @load="boyutla"
      >
      <canvas ref="canvas" class="absolute inset-0 w-full h-full cursor-crosshair" @click="tikla" />
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <input v-model="draftName" class="gi-input w-44" placeholder="Alan adı" :disabled="disabled || draft.length < 3" @keydown.enter="alanEkle">
      <button class="gi-btn gi-btn-primary" :disabled="disabled || draft.length < 3" @click="alanEkle">Alanı ekle</button>
      <button class="gi-btn gi-btn-ghost" :disabled="!draft.length" @click="sonNoktayiSil">Son noktayı sil</button>
      <button class="gi-btn gi-btn-ghost" :disabled="!draft.length" @click="taslakIptal">Çizimi iptal</button>
      <span v-if="draft.length" class="font-label-sm text-label-sm text-on-surface-variant">{{ draft.length }} nokta</span>
    </div>

    <ul v-if="areas.length" class="flex flex-wrap gap-2">
      <li v-for="(a, i) in areas" :key="a.name" class="flex items-center gap-2 px-2 py-1 border border-outline-technical rounded">
        <span class="w-3 h-3 rounded-sm" :style="{ background: COLORS[i % COLORS.length] }" />
        <span class="font-data-tabular text-data-tabular">{{ a.name }}</span>
        <button class="text-on-surface-variant hover:text-error" :disabled="disabled" title="Alanı sil" @click="alanSil(i)">
          <span class="material-symbols-outlined text-[16px]">close</span>
        </button>
      </li>
    </ul>

    <div class="flex flex-wrap items-center gap-2 border-t border-outline-variant pt-3">
      <button class="gi-btn gi-btn-primary" :disabled="disabled || kayitli || !areas.length" @click="kaydet">
        <span class="material-symbols-outlined text-[18px]">save</span> Alanları kaydet
      </button>
      <select v-model="sablonSecili" class="gi-input" :disabled="disabled">
        <option value="">Şablon seç…</option>
        <option v-for="s in sablonlar" :key="s.name" :value="s.name">{{ s.name }} ({{ s.area_count }} alan)</option>
      </select>
      <button class="gi-btn gi-btn-ghost" :disabled="disabled || !sablonSecili" @click="sablonUygula">Şablonu uygula</button>
      <input v-model="sablonAdi" class="gi-input w-40" placeholder="Yeni şablon adı" :disabled="disabled">
      <button class="gi-btn gi-btn-ghost" :disabled="disabled || !areas.length" @click="sablonKaydet">Şablon olarak kaydet</button>
    </div>
    <p v-if="hata" class="text-error font-label-sm text-label-sm">{{ hata }}</p>
    <p v-if="bilgi" class="text-on-surface-variant font-label-sm text-label-sm">{{ bilgi }}</p>
  </section>
</template>
