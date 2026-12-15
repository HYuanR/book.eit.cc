<script setup lang="ts">
const config = useResources()
const { uptime } = useUptime(config.site.launchedAt)
</script>

<template>
  <footer class="site-footer">
    <p class="site-uptime" aria-live="off">
      本站已运行<span data-uptime="years">{{ uptime?.years ?? '--' }}</span>年<span data-uptime="months">{{ uptime?.months ?? '--' }}</span>月<span data-uptime="days">{{ uptime?.days ?? '--' }}</span>日<span data-uptime="hours">{{ uptime?.hours ?? '--' }}</span>时<span data-uptime="minutes">{{ uptime?.minutes ?? '--' }}</span>分<span data-uptime="seconds">{{ uptime?.seconds ?? '--' }}</span>秒
    </p>
    <p>{{ config.site.copyright }}</p>
  </footer>
</template>
