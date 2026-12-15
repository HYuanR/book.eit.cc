<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

const { data: books } = await useFetch<BookSummary[]>('/api/books.json')

const categories = computed(() => {
  const map = new Map<string, { name: string; count: number; books: BookSummary[] }>()
  for (const book of books.value ?? []) {
    const name = book.category || '未分类'
    const item = map.get(name) ?? { name, count: 0, books: [] }
    item.count += 1
    item.books.push(book)
    map.set(name, item)
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
})

usePageSeo({
  title: '书籍分类',
  description: '按分类浏览书站全部书籍，点击分类进入分类页继续搜索和筛选。',
  path: '/categories/',
})
</script>

<template>
  <div class="browse-page">
    <header class="browse-header">
      <nav class="breadcrumb" aria-label="面包屑导航">
        <ol>
          <li><NuxtLink to="/">书库</NuxtLink></li>
          <li aria-current="page">分类</li>
        </ol>
      </nav>
      <p class="eyebrow">书库 · 分类</p>
      <h1>书籍分类</h1>
      <p class="browse-lead">按主题分类浏览全部书籍，点击进入分类页后可继续搜索和筛选。</p>
    </header>

    <div class="browse-grid">
      <NuxtLink
        v-for="item in categories"
        :key="item.name"
        class="browse-card"
        :to="`/categories/${encodeURIComponent(item.name)}/`"
      >
        <span class="browse-card-title">{{ item.name }}</span>
        <span class="browse-card-count">{{ item.count }} 部书籍</span>
        <span class="browse-card-books">{{ item.books.map((book) => book.title).join(' · ') }}</span>
      </NuxtLink>
    </div>
  </div>
</template>
