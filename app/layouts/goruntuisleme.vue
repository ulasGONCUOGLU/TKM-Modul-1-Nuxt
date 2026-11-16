<template>
  <div class="bg-background text-on-background flex h-screen overflow-hidden font-body-md">
    <GoruntuSidebar />
    <slot />
  </div>
</template>
<script setup lang="ts">
// Görüntü İşleme modülüne özel stiller yalnızca bu layout kullanıldığında yüklenir.
import '~/assets/css/goruntuisleme.css'
</script>
