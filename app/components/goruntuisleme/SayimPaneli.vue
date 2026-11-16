<script setup lang="ts">
import type { Counts } from '~/types/goruntu'

const props = defineProps<{ counts: Counts | null }>()

const gecisler = computed(() => (props.counts?.transitions ?? []).filter(t => t.count > 0)
  .sort((a, b) => b.count - a.count))
const toplamlar = computed(() => Object.entries(props.counts?.totals ?? {}).sort((a, b) => b[1] - a[1]))
const ziyaretler = computed(() => props.counts?.zone_visits ?? [])
const chips = (m: Record<string, number>) => Object.entries(m).map(([k, v]) => `${k}: ${v}`).join(' · ')
</script>

<template>
  <section class="gi-card p-4 flex flex-col gap-4">
    <h2 class="font-headline-md text-headline-md text-on-surface">Sayımlar</h2>

    <div v-if="toplamlar.length" class="flex flex-wrap gap-2">
      <div v-for="[cls, n] in toplamlar" :key="cls" class="px-3 py-2 border border-outline-technical rounded min-w-[96px]">
        <div class="font-label-sm text-label-sm text-on-surface-variant">{{ cls }}</div>
        <div class="font-headline-lg text-headline-lg text-on-surface">{{ n }}</div>
      </div>
    </div>

    <div>
      <h3 class="font-label-sm text-label-sm text-on-surface-variant mb-1">Alan → alan geçişleri</h3>
      <p v-if="!gecisler.length" class="font-label-sm text-label-sm text-on-surface-variant">Henüz geçiş yok.</p>
      <table v-else class="w-full text-left">
        <thead>
          <tr class="font-label-sm text-label-sm text-on-surface-variant border-b border-outline-variant">
            <th class="py-1">Nereden</th><th>Nereye</th><th class="text-right">Toplam</th><th class="pl-4">Sınıflara göre</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="t in gecisler" :key="t.from + '>' + t.to" class="border-b border-outline-variant/50 font-data-tabular text-data-tabular">
            <td class="py-1">{{ t.from }}</td><td>{{ t.to }}</td>
            <td class="text-right font-bold">{{ t.count }}</td>
            <td class="pl-4 text-on-surface-variant">{{ chips(t.by_class) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="ziyaretler.length">
      <h3 class="font-label-sm text-label-sm text-on-surface-variant mb-1">Alana giren araç</h3>
      <table class="w-full text-left">
        <tbody>
          <tr v-for="z in ziyaretler" :key="z.area" class="border-b border-outline-variant/50 font-data-tabular text-data-tabular">
            <td class="py-1">{{ z.area }}</td>
            <td class="text-right font-bold">{{ z.count }}</td>
            <td class="pl-4 text-on-surface-variant">{{ chips(z.by_class) }}</td>
            <td class="pl-4 text-on-surface-variant text-right">şu an içinde: {{ z.current }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
