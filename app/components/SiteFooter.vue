<script setup lang="ts">
const config = useResources()
</script>

<template>
  <footer class="site-footer">
    <p>{{ config.site.copyright }}</p>
  </footer>
</template>
