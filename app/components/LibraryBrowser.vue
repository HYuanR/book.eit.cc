<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

const props = defineProps<{
  books: BookSummary[]
  total: number
  currentPage: number
  totalPages: number
}>()

const config = useResources()
const page = config.pages.library
const router = useRouter()
const query = ref('')

function goSearch() {
  const keyword = query.value.trim()
  router.push({
    path: '/search/',
    query: keyword ? { q: keyword, mode: 'fuzzy' } : {},
  })
}

function pageHref(target: number) {
  return target === 1 ? '/' : `/page/${target}/`
}
</script>

<template>
  <div class="library-page">
    <section class="library-hero">
      <p class="eyebrow">{{ config.site.name }} · 书库</p>
      <h1>{{ page.heading }}</h1>
      <p class="library-intro">{{ page.description }}</p>
    </section>

    <section class="library-toolbar" aria-label="书库筛选">
      <form class="search-field" role="search" @submit.prevent="goSearch">
        <svg
          class="search-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </svg>
        <label class="visually-hidden" for="book-search">搜索书籍</label>
        <input
          id="book-search"
          v-model="query"
          class="search-input"
          type="search"
          :placeholder="page.searchPlaceholder"
          autocomplete="off"
        >
      </form>
      <div class="library-toolbar-right">
        <p class="library-count">
          共 {{ total }} 部书籍 · 第 {{ currentPage }} / {{ totalPages }} 页
        </p>
        <NuxtLink class="library-advanced-link" :to="query.trim() ? { path: '/search/', query: { q: query.trim() } } : '/search/'">
          高级搜索 →
        </NuxtLink>
      </div>
    </section>

    <section v-if="books.length" class="book-grid" aria-label="书籍列表">
      <BookCard v-for="(book, index) in books" :key="book.id" :book="book" />
    </section>

    <p v-else class="empty-state library-empty">{{ page.empty }}</p>

    <PaginationNav
      class="library-pagination"
      :current-page="currentPage"
      :total-pages="totalPages"
      :link-for="pageHref"
    />
  </div>
</template>
