<script setup lang="ts">
const { active } = useTopLoading()
</script>

<template>
  <div v-if="active" class="top-loading-bar" role="progressbar" aria-label="正在加载">
    <div class="top-loading-bar__indicator" />
  </div>
</template>
