<script setup lang="ts">
import type { VideoInfo } from '~/types/goruntu'

const props = defineProps<{ selectedId: string | null, disabled?: boolean }>()
const emit = defineEmits<{ (e: 'select', v: VideoInfo | null): void }>()

const api = useGoruntuApi()
const videos = ref<VideoInfo[]>([])
const hata = ref('')
const oran = ref(0)
const yukleniyor = ref(false)
let iptal: (() => void) | null = null
const dosyaInput = ref<HTMLInputElement | null>(null)

const mb = (b: number) => (b / 1048576).toFixed(0) + ' MB'
const sure = (s: number) => `${Math.floor(s / 60)} dk ${Math.round(s % 60)} sn`

async function yenile() {
  try {
    videos.value = await api.videolar()
    hata.value = ''
  } catch (e) { hata.value = (e as Error).message }
}

async function dosyaSecildi(ev: Event) {
  const f = (ev.target as HTMLInputElement).files?.[0]
  ;(ev.target as HTMLInputElement).value = ''
  if (!f) return
  hata.value = ''
  yukleniyor.value = true
  oran.value = 0
  const { promise, iptal: iptalFn } = api.videoYukle(f, o => (oran.value = o))
  iptal = iptalFn
  try {
    const v = await promise
    await yenile()
    emit('select', v)
  } catch (e) { hata.value = (e as Error).message } finally {
    yukleniyor.value = false
    iptal = null
  }
}

async function sil(v: VideoInfo) {
  if (!confirm(`"${v.name}" silinsin mi? Çizilen alanlar da silinir.`)) return
  try {
    await api.videoSil(v.id)
    if (props.selectedId === v.id) emit('select', null)
    await yenile()
  } catch (e) { hata.value = (e as Error).message }
}

onMounted(yenile)
defineExpose({ yenile })
</script>

<template>
  <section class="gi-card p-4 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-3">
      <h2 class="font-headline-md text-headline-md text-on-surface">1. Video</h2>
      <div class="flex gap-2">
        <button v-if="yukleniyor" class="gi-btn gi-btn-danger" @click="iptal?.()">İptal</button>
        <button class="gi-btn gi-btn-primary" :disabled="yukleniyor || disabled" @click="dosyaInput?.click()">
          <span class="material-symbols-outlined text-[18px]">upload</span> Video yükle
        </button>
        <input ref="dosyaInput" type="file" accept=".mp4,.avi,.mkv,.mov,.m4v,.wmv,.webm,video/*" class="hidden" @change="dosyaSecildi">
      </div>
    </div>

    <div v-if="yukleniyor" class="flex flex-col gap-1">
      <div class="h-2 bg-surface-variant rounded overflow-hidden">
        <div class="h-full bg-electric-blue transition-all" :style="{ width: (oran * 100).toFixed(1) + '%' }" />
      </div>
      <span class="font-label-sm text-label-sm text-on-surface-variant">Yükleniyor… %{{ (oran * 100).toFixed(0) }} — sekmeyi kapatmayın</span>
    </div>
    <p v-if="hata" class="text-error font-label-sm text-label-sm">{{ hata }}</p>

    <p v-if="!videos.length && !yukleniyor" class="text-on-surface-variant font-label-sm text-label-sm">
      Henüz yüklenmiş video yok. Bilgisayarınızdaki bir video dosyasını yükleyin.
    </p>
    <ul v-else class="flex flex-col divide-y divide-outline-variant max-h-56 overflow-y-auto">
      <li
        v-for="v in videos" :key="v.id"
        class="flex items-center gap-3 py-2 px-2 cursor-pointer rounded"
        :class="v.id === selectedId ? 'bg-secondary-container text-on-primary-container' : 'hover:bg-surface-variant'"
        @click="!disabled && emit('select', v)"
      >
        <span class="material-symbols-outlined text-[20px]">movie</span>
        <div class="flex-1 min-w-0">
          <div class="truncate font-data-tabular text-data-tabular">{{ v.name }}</div>
          <div class="font-label-sm text-label-sm text-on-surface-variant">
            {{ v.width }}×{{ v.height }} · {{ v.fps.toFixed(0) }} fps · {{ sure(v.duration_sec) }} · {{ mb(v.size_bytes) }}
          </div>
        </div>
        <button class="text-on-surface-variant hover:text-error p-1" title="Sil" :disabled="disabled" @click.stop="sil(v)">
          <span class="material-symbols-outlined text-[18px]">delete</span>
        </button>
      </li>
    </ul>
  </section>
</template>
