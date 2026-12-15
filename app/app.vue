<script setup lang="ts">
useGlobalHead()
</script>

<template>
  <NuxtLoadingIndicator color="#0969da" finish-color="#0969da" :height="3" :duration="1800" />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
