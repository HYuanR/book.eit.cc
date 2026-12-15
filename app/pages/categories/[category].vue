<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

const route = useRoute()
const category = decodeURIComponent(String(route.params.category))

const { data: books } = await useFetch<BookSummary[]>('/api/books.json')
const allBooks = computed(() => (books.value ?? []).filter((book) => (book.category || '未分类') === category))

if (!allBooks.value.length) {
  throw createError({ statusCode: 404, statusMessage: 'Category Not Found', fatal: true })
}

const keyword = ref('')
const filteredBooks = computed(() => {
  const query = keyword.value.trim().toLowerCase()
  if (!query) return allBooks.value
  return allBooks.value.filter((book) =>
    [book.title, book.author, book.description, ...(book.tags ?? [])]
      .join(' ')
      .toLowerCase()
      .includes(query),
  )
})

usePageSeo({
  title: `${category}分类`,
  description: `书站「${category}」分类下的全部书籍，支持分类内搜索，并可跳转高级搜索进行精确筛选。`,
  path: `/categories/${encodeURIComponent(category)}/`,
})
</script>

<template>
  <div class="browse-page">
    <header class="browse-header">
      <nav class="breadcrumb" aria-label="面包屑导航">
        <ol>
          <li><NuxtLink to="/">书库</NuxtLink></li>
          <li><NuxtLink to="/categories/">分类</NuxtLink></li>
          <li aria-current="page">{{ category }}</li>
        </ol>
      </nav>
      <p class="eyebrow">分类</p>
      <h1>{{ category }}</h1>
      <p class="browse-lead">共 {{ allBooks.length }} 部书籍</p>
    </header>

    <div class="browse-tools">
      <div class="search-field">
        <label class="visually-hidden" :for="`category-search-${category}`">在分类内搜索</label>
        <input
          :id="`category-search-${category}`"
          v-model="keyword"
          class="search-input"
          type="search"
          :placeholder="`在「${category}」中搜索书名、作者或标签`"
          autocomplete="off"
        >
      </div>
      <NuxtLink
        class="browse-more-link"
        :to="{ path: '/search/', query: { category } }"
      >
        在高级搜索中筛选 →
      </NuxtLink>
    </div>

    <section v-if="filteredBooks.length" class="book-grid" aria-label="分类书籍">
      <BookCard v-for="book in filteredBooks" :key="book.id" :book="book" />
    </section>
    <p v-else class="empty-state browse-empty">没有找到匹配的书籍。</p>
  </div>
</template>
