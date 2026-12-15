<script setup lang="ts">
import type { TocEntry } from 'zreader/react'

definePageMeta({ layout: false })

interface ChapterContent {
  slug: string
  html: string
  toc: TocEntry[]
  contentHash: string
}

const route = useRoute()
const resources = useResources()
const slug = String(route.params.slug)
const chapter = resources.chapters.find((item) => item.slug === slug)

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
const { book, books } = useBookCatalog()
const { theme, setTheme } = useTheme()
const pagePath = `/chapter/${currentChapter.slug}/`

const { url } = usePageSeo({
  title: displayTitle,
  description: currentChapter.description ?? resources.book.description,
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
        description: currentChapter.description,
        url,
        isPartOf: {
          '@type': 'Book',
          name: book.title,
          author: book.authors.map((name) => ({ '@type': 'Person', name })),
        },
      }),
    },
  ],
})

const { data: content } = await useFetch<ChapterContent>(
  `/api/chapters/${currentChapter.slug}.json`,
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
        :book-id="book.id"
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
        <NuxtLink to="/chapter/">← 章节目录</NuxtLink>
        <span>{{ currentChapter.title }}</span>
      </nav>
      <article class="prose reader-fallback-content">
        <h1>{{ displayTitle }}</h1>
        <div v-html="content!.html" />
      </article>
    </div>
  </div>
</template>
