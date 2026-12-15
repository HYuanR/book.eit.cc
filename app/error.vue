<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const config = useResources()
const isNotFound = computed(() => props.error.statusCode === 404)
const title = computed(() => (isNotFound.value ? '页面不存在' : '访问出错'))

useGlobalHead()
useHead({
  title: () => `${title.value} - ${config.site.name}`,
  meta: [
    { name: 'description', content: () => (isNotFound.value ? '请求的页面不存在。' : '页面访问出错。') },
    { name: 'robots', content: 'noindex' },
  ],
})

const goHome = () => clearError({ redirect: '/' })
</script>

<template>
  <NuxtLoadingIndicator color="#0969da" finish-color="#0969da" :height="3" :duration="1800" />
  <NuxtLayout>
    <h1 v-if="isNotFound">404 — 页面不存在</h1>
    <h1 v-else>{{ error.statusCode || 500 }} — 访问出错</h1>
    <p v-if="isNotFound">你访问的页面不存在或已被移动。</p>
    <p v-else>页面访问出错，请稍后再试。</p>
    <p><a href="/" @click.prevent="goHome">返回首页</a></p>
  </NuxtLayout>
</template>
