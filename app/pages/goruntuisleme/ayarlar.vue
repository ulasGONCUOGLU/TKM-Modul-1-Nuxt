<script setup lang="ts">
import type { SettingsResponse } from '~/types/goruntu'

definePageMeta({ layout: 'goruntuisleme' })

const api = useGoruntuApi()
const data = ref<SettingsResponse | null>(null)
const form = ref<SettingsResponse['settings'] | null>(null)
const hata = ref('')
const bilgi = ref('')
const kilitli = ref(false)

async function yukle() {
  try {
    data.value = await api.ayarlar()
    form.value = { ...data.value.settings }
    const m = await api.oturumMevcut()
    kilitli.value = !!m.session && ['starting', 'running', 'paused'].includes(m.session.state)
  } catch (e) { hata.value = (e as Error).message }
}

async function kaydet() {
  if (!form.value) return
  hata.value = ''; bilgi.value = ''
  const { allowed_classes: _ignored, ...patch } = form.value
  try {
    const r = await api.ayarKaydet(patch)
    form.value = { ...r.settings }
    bilgi.value = 'Ayarlar kaydedildi.'
  } catch (e) { hata.value = (e as Error).message }
}

onMounted(yukle)
</script>

<template>
  <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
    <AppHeader title="Görüntü İşleme" />
    <main class="flex-1 overflow-y-auto p-margin-canvas">
      <div class="max-w-3xl mx-auto flex flex-col gap-margin-canvas">
        <h1 class="font-display text-display text-on-surface">Ayarlar</h1>
        <p v-if="hata" class="text-error font-label-sm text-label-sm">{{ hata }}</p>
        <p v-if="kilitli" class="text-tertiary font-label-sm text-label-sm">Analiz sürerken ayarlar değiştirilemez.</p>

        <section v-if="form && data" class="gi-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            Sayım güven eşiği ({{ form.count_conf }})
            <input v-model.number="form.count_conf" type="range" min="0.05" max="0.99" step="0.01">
          </label>
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            IoU ({{ form.iou }})
            <input v-model.number="form.iou" type="range" min="0.1" max="0.95" step="0.01">
          </label>
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            Takipçi
            <select v-model="form.tracker" class="gi-input"><option v-for="t in data.choices.tracker" :key="t">{{ t }}</option></select>
          </label>
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            Kalite modu
            <select v-model="form.mode" class="gi-input"><option v-for="t in data.choices.mode" :key="t">{{ t }}</option></select>
          </label>
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            Cihaz
            <select v-model="form.device" class="gi-input"><option v-for="t in data.choices.device" :key="t">{{ t }}</option></select>
          </label>
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            Alanda onay karesi
            <input v-model.number="form.min_frames_in_zone" type="number" min="1" max="30" class="gi-input">
          </label>
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            Parlaklık
            <input v-model.number="form.brightness" type="number" min="-100" max="100" class="gi-input">
          </label>
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            İz uzunluğu
            <input v-model.number="form.trace_length" type="number" min="0" max="200" class="gi-input">
          </label>
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            Akış genişliği (px) — küçük = daha az yük
            <input v-model.number="form.stream_max_width" type="number" min="320" max="3840" step="10" class="gi-input">
          </label>
          <label class="flex flex-col gap-1 font-label-sm text-label-sm text-on-surface-variant">
            JPEG kalitesi
            <input v-model.number="form.jpeg_quality" type="number" min="30" max="95" class="gi-input">
          </label>
          <label class="flex items-center gap-2 font-label-sm text-label-sm text-on-surface-variant">
            <input v-model="form.half" type="checkbox"> Yarı hassasiyet (yalnızca NVIDIA GPU)
          </label>
          <div class="sm:col-span-2 flex items-center gap-3">
            <button class="gi-btn gi-btn-primary" :disabled="kilitli" @click="kaydet">Kaydet</button>
            <span v-if="bilgi" class="font-label-sm text-label-sm text-on-surface-variant">{{ bilgi }}</span>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>
