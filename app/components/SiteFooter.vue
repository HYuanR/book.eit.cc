<script setup lang="ts">
const config = useResources()
const { uptime } = useUptime(config.site.launchedAt)

function isFileOrExternalLink(to: string) {
  return /^(https?:|mailto:|tel:)/.test(to) || to.endsWith('.xml')
}
</script>

<template>
  <footer class="site-footer">
    <div class="site-footer-main">
      <div class="site-footer-brand">
        <p class="site-footer-name">{{ config.site.name }}</p>
        <p class="site-footer-desc">{{ config.site.description }}</p>
        <p class="site-footer-contact">
          站长邮箱：<a :href="`mailto:${config.contact.email}`">{{ config.contact.email }}</a>
        </p>
      </div>

      <nav class="site-footer-nav" aria-label="页脚导航">
        <div v-for="group in config.footerNavigation" :key="group.title" class="site-footer-col">
          <p class="site-footer-heading">{{ group.title }}</p>
          <ul>
            <li v-for="link in group.links" :key="link.to">
              <a v-if="isFileOrExternalLink(link.to)" :href="link.to">{{ link.label }}</a>
              <NuxtLink v-else :to="link.to">{{ link.label }}</NuxtLink>
            </li>
          </ul>
        </div>
      </nav>
    </div>

    <div class="site-footer-bottom">
      <p class="site-uptime" aria-live="off">
        本站已运行<span data-uptime="years">{{ uptime?.years ?? '--' }}</span>年<span data-uptime="months">{{ uptime?.months ?? '--' }}</span>月<span data-uptime="days">{{ uptime?.days ?? '--' }}</span>日<span data-uptime="hours">{{ uptime?.hours ?? '--' }}</span>时<span data-uptime="minutes">{{ uptime?.minutes ?? '--' }}</span>分<span data-uptime="seconds">{{ uptime?.seconds ?? '--' }}</span>秒
      </p>
      <p>{{ config.site.copyright }}</p>
    </div>
  </footer>
</template>
