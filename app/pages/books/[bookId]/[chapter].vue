<script setup lang="ts">
import type { TocEntry } from 'zreader/react'
import type { BookManifest } from '~/composables/useBook'

definePageMeta({ layout: false })

interface ChapterContent {
  bookId: string
  slug: string
  html: string
  toc: TocEntry[]
  contentHash: string
}

const route = useRoute()
const config = useResources()
const bookId = String(route.params.bookId)
const chapterSlug = String(route.params.chapter)

const { data: book } = await useFetch<BookManifest>(`/api/books/${bookId}.json`)
if (!book.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Book Not Found',
    fatal: true,
  })
}

const currentBook = book.value
const chapter = currentBook.chapters.find((item) => item.slug === chapterSlug)
if (!chapter) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Chapter Not Found',
    fatal: true,
  })
}

const currentChapter = chapter
const displayTitle = currentChapter.label
  ? `${currentChapter.label} ${currentChapter.title}`
  : currentChapter.title

const { book: bookMeta, books } = useBookCatalog(currentBook)
const { theme, setTheme } = useTheme()
const bookHref = `/books/${currentBook.id}/`
const pagePath = `/books/${currentBook.id}/${currentChapter.slug}/`

const { url } = usePageSeo({
  title: displayTitle,
  description: currentChapter.description ?? currentBook.description,
  path: pagePath,
})

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Chapter',
        name: displayTitle,
        description: currentChapter.description ?? currentBook.description,
        url,
        isPartOf: {
          '@type': 'Book',
          name: bookMeta.title,
          url: `${config.site.url}${bookHref}`,
          author: bookMeta.authors.map((name) => ({ '@type': 'Person', name })),
        },
      }),
    },
  ],
})

const { data: content } = await useFetch<ChapterContent>(
  `/api/books/${currentBook.id}/chapters/${currentChapter.slug}.json`,
)

if (!content.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Chapter Content Not Found',
    fatal: true,
  })
}

const readerReady = ref(false)

function handleThemeChange(mode: 'light' | 'dark') {
  if (theme.value !== mode) {
    setTheme(mode)
  }
}
</script>

<template>
  <div class="reader-page">
    <div v-show="readerReady" class="zreader-host">
      <ReaderIsland
        :books="books"
        :book-id="bookMeta.id"
        :chapter-id="currentChapter.slug"
        :html="content!.html"
        :toc="content!.toc"
        :content-hash="content!.contentHash"
        :initial-theme="theme"
        @ready="readerReady = true"
        @theme-change="handleThemeChange"
      />
    </div>

    <div v-if="!readerReady" class="reader-fallback">
      <nav class="reader-fallback-nav" aria-label="阅读导航">
        <NuxtLink :to="bookHref">← {{ currentBook.title }}</NuxtLink>
        <span>{{ displayTitle }}</span>
        <span class="reader-fallback-status" aria-hidden="true">
          <span class="reader-spinner" />
          正在加载阅读器
        </span>
      </nav>
      <article class="prose reader-fallback-content">
        <h1>{{ displayTitle }}</h1>
        <div v-html="content!.html" />
      </article>
    </div>
  </div>
</template>
