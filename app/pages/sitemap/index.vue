<script setup lang="ts">
interface SitemapBook {
  id: string
  title: string
  author: string
  chapters: Array<{
    slug: string
    title: string
    label?: string
  }>
}

const { data: books } = await useFetch<SitemapBook[]>('/api/sitemap.json')

usePageSeo({
  title: '网站地图',
  description: '书站网站地图，列出全部书籍与章节，方便快速查找内容。',
  path: '/sitemap/',
})
</script>

<template>
  <div class="static-page sitemap-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <ol>
        <li><NuxtLink to="/">书库</NuxtLink></li>
        <li aria-current="page">网站地图</li>
      </ol>
    </nav>

    <header class="static-page-header">
      <p class="eyebrow">站点导航</p>
      <h1>网站地图</h1>
      <p class="static-page-lead">本站全部书籍与章节索引。</p>
    </header>

    <div class="sitemap-books">
      <section v-for="book in books ?? []" :key="book.id" class="sitemap-book">
        <h2>
          <NuxtLink :to="`/books/${book.id}/`">{{ book.title }}</NuxtLink>
          <span class="sitemap-author">{{ book.author }}</span>
        </h2>
        <ol class="sitemap-chapters">
          <li v-for="chapter in book.chapters" :key="chapter.slug">
            <NuxtLink :to="`/books/${book.id}/${chapter.slug}/`">
              <span v-if="chapter.label" class="chapter-list-label">{{ chapter.label }}</span>
              <span>{{ chapter.title }}</span>
            </NuxtLink>
          </li>
        </ol>
      </section>
    </div>

    <p class="static-page-note">
      同时提供 <a href="/sitemap.xml">XML 网站地图</a> 供搜索引擎使用。
    </p>
  </div>
</template>
