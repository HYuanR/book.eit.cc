<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

const config = useResources()
const page = config.pages.library

const { data: books } = await useFetch<BookSummary[]>('/api/books.json')
const bookList = computed(() => books.value ?? [])
const query = ref('')

const filteredBooks = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return bookList.value

  return bookList.value.filter((book) => {
    const haystack = [
      book.title,
      book.author,
      book.description,
      ...(book.tags ?? []),
    ].join(' ').toLowerCase()
    return haystack.includes(keyword)
  })
})

const { url } = usePageSeo({
  title: page.title,
  description: page.description,
  path: '/',
})

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: page.heading,
        description: page.description,
        url,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: bookList.value.map((book, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: book.title,
            url: `${config.site.url}/books/${book.id}/`,
          })),
        },
      }),
    },
  ],
})
</script>

<template>
  <div class="library-page">
    <section class="library-hero">
      <p class="eyebrow">{{ config.site.name }} · 书库</p>
      <h1>{{ page.heading }}</h1>
      <p class="library-intro">{{ page.description }}</p>
    </section>

    <section class="library-toolbar" aria-label="书库筛选">
      <div class="search-field">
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
      </div>
      <p class="library-count">
        共 {{ bookList.length }} 部书籍<span v-if="query.trim()"> · 找到 {{ filteredBooks.length }} 部</span>
      </p>
    </section>

    <section v-if="filteredBooks.length" class="book-grid" aria-label="书籍列表">
      <article v-for="book in filteredBooks" :key="book.id" class="book-card">
        <NuxtLink class="book-card-link" :to="`/books/${book.id}/`">
          <BookCover :book="book" />
          <div class="book-card-body">
            <h2 class="book-card-title">{{ book.title }}</h2>
            <p class="book-card-author">{{ book.author }}</p>
            <p class="book-card-desc">{{ book.description }}</p>
            <div class="book-card-meta">
              <span>{{ book.chapterCount }} 章</span>
              <span v-for="tag in (book.tags ?? []).slice(0, 2)" :key="tag" class="tag">
                {{ tag }}
              </span>
            </div>
          </div>
        </NuxtLink>
      </article>
    </section>

    <p v-else class="empty-state library-empty">{{ page.empty }}</p>
  </div>
</template>
