<script setup lang="ts">
interface TagInfo {
  name: string
  count: number
}

const { data } = await useFetch<TagInfo[]>('/api/tags.json')
const tags = computed(() => data.value ?? [])

usePageSeo({
  title: '书籍标签',
  description: '按标签浏览书站全部书籍，点击标签进入标签页继续搜索和筛选。',
  path: '/tags/',
})
</script>

<template>
  <div class="browse-page">
    <header class="browse-header">
      <nav class="breadcrumb" aria-label="面包屑导航">
        <ol>
          <li><NuxtLink to="/">书库</NuxtLink></li>
          <li aria-current="page">标签</li>
        </ol>
      </nav>
      <p class="eyebrow">书库 · 标签</p>
      <h1>书籍标签</h1>
      <p class="browse-lead">按标签浏览相关书籍与主题，点击进入标签页后可继续搜索和筛选。</p>
    </header>

    <div class="tag-cloud">
      <NuxtLink
        v-for="item in tags"
        :key="item.name"
        class="tag browse-tag"
        :to="`/tags/${encodeURIComponent(item.name)}/`"
      >
        {{ item.name }}
        <span class="browse-tag-count">{{ item.count }}</span>
      </NuxtLink>
    </div>
  </div>
</template>
