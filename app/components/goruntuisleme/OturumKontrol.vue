<script setup lang="ts">
import type { SessionStatus } from '~/types/goruntu'

const props = defineProps<{ session: SessionStatus, busy?: boolean }>()
const emit = defineEmits<{ (e: 'pause' | 'resume' | 'stop'): void }>()

const etiket: Record<string, string> = {
  starting: 'Başlıyor', running: 'Çalışıyor', paused: 'Duraklatıldı',
  finished: 'Bitti', stopped: 'Durduruldu', error: 'Hata'
}
const renk = computed(() => ({
  running: 'text-electric-blue', paused: 'text-tertiary', finished: 'text-primary',
  stopped: 'text-on-surface-variant', error: 'text-error', starting: 'text-on-surface-variant'
}[props.session.state]))
const aktif = computed(() => ['starting', 'running', 'paused'].includes(props.session.state))
const yuzde = computed(() => props.session.progress == null ? null : Math.round(props.session.progress * 100))
function sure(s: number | null) {
  if (s == null) return '—'
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sn = Math.round(s % 60)
  return h ? `${h} sa ${m} dk` : m ? `${m} dk ${sn} sn` : `${sn} sn`
}
</script>

<template>
  <section class="gi-card p-4 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-3 flex-wrap">
      <div class="flex items-center gap-3">
        <span class="font-headline-md text-headline-md" :class="renk">{{ etiket[session.state] }}</span>
        <span class="font-label-sm text-label-sm text-on-surface-variant">
          {{ session.mode === 'fast' ? 'Hızlı analiz' : 'İzleyerek' }}<template v-if="session.mode === 'fast' && session.frame_step > 1"> · her {{ session.frame_step }}. kare</template>
        </span>
      </div>
      <div class="flex gap-2">
        <button v-if="session.state === 'running'" class="gi-btn gi-btn-ghost" :disabled="busy" @click="emit('pause')">
          <span class="material-symbols-outlined text-[18px]">pause</span> Duraklat
        </button>
        <button v-if="session.state === 'paused'" class="gi-btn gi-btn-primary" :disabled="busy" @click="emit('resume')">
          <span class="material-symbols-outlined text-[18px]">play_arrow</span> Devam
        </button>
        <button v-if="aktif" class="gi-btn gi-btn-danger" :disabled="busy" @click="emit('stop')">
          <span class="material-symbols-outlined text-[18px]">stop</span> Durdur
        </button>
      </div>
    </div>

    <div class="flex flex-col gap-1">
      <div class="h-2 bg-surface-variant rounded overflow-hidden">
        <div class="h-full bg-electric-blue transition-all" :style="{ width: (yuzde ?? 0) + '%' }" />
      </div>
      <div class="flex justify-between font-label-sm text-label-sm text-on-surface-variant flex-wrap gap-x-4">
        <span>{{ yuzde != null ? '%' + yuzde : '' }} · kare {{ session.frame_idx }}<template v-if="session.frame_count"> / {{ session.frame_count }}</template></span>
        <span>{{ session.fps }} kare/sn · geçen {{ sure(session.elapsed_sec) }}<template v-if="session.state === 'running'"> · kalan ≈ {{ sure(session.eta_sec) }}</template></span>
      </div>
    </div>

    <p v-if="session.warning" class="font-label-sm text-label-sm text-tertiary">⚠ {{ session.warning }}</p>
    <p v-if="session.message" class="font-label-sm text-label-sm text-error">{{ session.message }}</p>
  </section>
</template>
