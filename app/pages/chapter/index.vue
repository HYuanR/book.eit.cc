<script setup lang="ts">
const config = useResources()
const page = config.pages.chapters

const { url } = usePageSeo({
  title: page.title,
  description: page.description,
  path: '/chapter/',
})

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: '首页',
            item: `${config.site.url}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: page.title,
            item: url,
          },
        ],
      }),
    },
  ],
})
</script>

<template>
  <div>
    <nav class="breadcrumb" aria-label="面包屑导航">
      <ol>
        <li><NuxtLink to="/">首页</NuxtLink></li>
        <li aria-current="page">{{ page.title }}</li>
      </ol>
    </nav>

    <h1>{{ page.title }}</h1>

    <ol v-if="config.chapters.length" class="chapter-list">
      <li v-for="chapter in config.chapters" :key="chapter.href">
        <NuxtLink :to="chapter.href">
          <span class="chapter-list-title">
            <span v-if="chapter.label" class="chapter-list-label">{{ chapter.label }}</span>
            <span>{{ chapter.title }}</span>
          </span>
        </NuxtLink>
      </li>
    </ol>
    <p v-else class="empty-state">{{ page.empty }}</p>
  </div>
</template>
