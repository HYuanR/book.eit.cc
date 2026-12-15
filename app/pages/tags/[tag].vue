<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

const route = useRoute()
const tag = decodeURIComponent(String(route.params.tag))

const { data: books } = await useFetch<BookSummary[]>('/api/books.json')
const allBooks = computed(() =>
  (books.value ?? []).filter((book) => (book.tags ?? []).includes(tag)),
)

if (!allBooks.value.length) {
  throw createError({ statusCode: 404, statusMessage: 'Tag Not Found', fatal: true })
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
  title: `${tag}标签`,
  description: `书站「${tag}」标签下的全部书籍，支持标签内搜索，并可跳转高级搜索进行精确筛选。`,
  path: `/tags/${encodeURIComponent(tag)}/`,
})
</script>

<template>
  <div class="browse-page">
    <header class="browse-header">
      <nav class="breadcrumb" aria-label="面包屑导航">
        <ol>
          <li><NuxtLink to="/">书库</NuxtLink></li>
          <li><NuxtLink to="/tags/">标签</NuxtLink></li>
          <li aria-current="page">{{ tag }}</li>
        </ol>
      </nav>
      <p class="eyebrow">标签</p>
      <h1>{{ tag }}</h1>
      <p class="browse-lead">共 {{ allBooks.length }} 部书籍</p>
    </header>

    <div class="browse-tools">
      <div class="search-field">
        <label class="visually-hidden" :for="`tag-search-${tag}`">在标签内搜索</label>
        <input
          :id="`tag-search-${tag}`"
          v-model="keyword"
          class="search-input"
          type="search"
          :placeholder="`在「${tag}」中搜索书名、作者或标签`"
          autocomplete="off"
        >
      </div>
      <NuxtLink
        class="browse-more-link"
        :to="{ path: '/search/', query: { tag } }"
      >
        在高级搜索中筛选 →
      </NuxtLink>
    </div>

    <section v-if="filteredBooks.length" class="book-grid" aria-label="标签书籍">
      <BookCard v-for="book in filteredBooks" :key="book.id" :book="book" />
    </section>
    <p v-else class="empty-state browse-empty">没有找到匹配的书籍。</p>
  </div>
</template>
