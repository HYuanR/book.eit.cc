<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

definePageMeta({
  key: (route) => route.fullPath,
})

interface CategoryResponse {
  category: string
  total: number
  books: BookSummary[]
}

const PAGE_SIZE = 24
const route = useRoute()
const category = decodeURIComponent(String(route.params.category))

const { data } = await useFetch<CategoryResponse>(`/api/categories/${encodeURIComponent(category)}.json`)
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Category Not Found', fatal: true })
}
const allBooks = computed(() => data.value?.books ?? [])

const keyword = ref('')
const currentPage = ref(1)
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
const totalPages = computed(() => Math.max(1, Math.ceil(filteredBooks.value.length / PAGE_SIZE)))
const visibleBooks = computed(() =>
  filteredBooks.value.slice((currentPage.value - 1) * PAGE_SIZE, currentPage.value * PAGE_SIZE),
)

watch([keyword, () => data.value?.category], () => {
  currentPage.value = 1
})
watch(totalPages, (total) => {
  if (currentPage.value > total) currentPage.value = total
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
      <p class="browse-lead">
        共 {{ data.total }} 部书籍<span v-if="keyword.trim()"> · 找到 {{ filteredBooks.length }} 部</span>
      </p>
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

    <section v-if="visibleBooks.length" class="book-grid" aria-label="分类书籍">
      <BookCard v-for="book in visibleBooks" :key="book.id" :book="book" />
    </section>
    <p v-else class="empty-state browse-empty">没有找到匹配的书籍。</p>

    <PaginationNav
      :current-page="currentPage"
      :total-pages="totalPages"
      @change="currentPage = $event"
    />
  </div>
</template>
