<script setup lang="ts">
const route = useRoute()
const navItems = [
  { label: 'Analiz', icon: 'analytics', to: '/goruntuisleme' },
  { label: 'Analizler', icon: 'history', to: '/goruntuisleme/analizler' },
  { label: 'Modeller', icon: 'neurology', to: '/goruntuisleme/modeller' },
  { label: 'Ayarlar', icon: 'tune', to: '/goruntuisleme/ayarlar' }
]
const isActive = (to: string) => route.path === to
</script>

<template>
  <aside class="hidden md:flex flex-col h-screen w-[15vw] min-w-[180px] bg-surface-container border-r border-outline-variant shrink-0 overflow-y-auto z-20">
    <div class="p-gutter border-b border-outline-technical flex items-center gap-gutter">
      <div class="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center shrink-0 border border-outline-technical">
        <span class="material-symbols-outlined text-primary">image_search</span>
      </div>
      <div class="flex flex-col overflow-hidden flex-1">
        <span class="font-headline-md text-headline-md font-bold text-primary truncate">Ops Console</span>
        <span class="font-label-sm text-label-sm text-on-surface-variant truncate">Görüntü İşleme</span>
      </div>
      <NuxtLink to="/" title="Modüllere dön" class="shrink-0 text-on-surface-variant hover:text-primary p-1 rounded">
        <span class="material-symbols-outlined text-[20px]">apps</span>
      </NuxtLink>
    </div>
    <nav class="flex-1 py-gutter flex flex-col gap-base-unit">
      <NuxtLink
        v-for="item in navItems" :key="item.to" :to="item.to"
        class="flex items-center gap-4 px-4 py-2 transition-colors"
        :class="isActive(item.to)
          ? 'border-l-2 border-primary bg-secondary-container text-on-primary-container'
          : 'text-on-surface-variant hover:bg-surface-variant'"
      >
        <span class="material-symbols-outlined">{{ item.icon }}</span>
        <span class="font-label-sm text-label-sm" :class="{ 'font-bold': isActive(item.to) }">{{ item.label }}</span>
      </NuxtLink>
    </nav>
  </aside>
</template>
