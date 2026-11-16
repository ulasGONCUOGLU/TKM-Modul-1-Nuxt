<script setup lang="ts">
definePageMeta({ layout: 'goruntuisleme' })
</script>

<template>
  <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
    <AppHeader title="Görüntü İşleme" />
    <main class="flex-1 overflow-y-auto p-margin-canvas">
      <div class="max-w-max-content-width mx-auto flex flex-col gap-margin-canvas">
        <h1 class="font-display text-display text-on-surface">Modeller</h1>
        <ModelListesi />
      </div>
    </main>
  </div>
</template>
