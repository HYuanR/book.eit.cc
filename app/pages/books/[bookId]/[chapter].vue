<script setup lang="ts">
import type { TocEntry } from 'zreader/react'
import type { BookManifest } from '~/composables/useBook'
import { downloadRemoteFile } from '~/utils/download'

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
const readerFailed = ref(false)
const copied = ref(false)
const { begin: beginLoading, end: endLoading } = useTopLoading()
let copyTimer: ReturnType<typeof setTimeout> | null = null

const downloadUrl = computed(() => currentBook.downloadUrl || '')

function handleReaderFailed() {
  readerFailed.value = true
}

async function downloadWholeBook() {
  if (!downloadUrl.value) return
  await downloadRemoteFile(downloadUrl.value, `${currentBook.title}.txt`)
}

onMounted(() => {
  beginLoading('reader')
})

watch([readerReady, readerFailed], ([ready, failed]) => {
  if (ready || failed) endLoading('reader')
})

function handleThemeChange(mode: 'light' | 'dark') {
  if (theme.value !== mode) {
    setTheme(mode)
  }
}

function getChapterText() {
  const article = document.querySelector('.zreader-island article')
  return article?.innerText?.trim()
    || document.querySelector('.zreader-island')?.innerText?.trim()
    || ''
}

async function copyChapter() {
  const text = getChapterText()
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => { copied.value = false }, 1600)
  } catch {
    // 忽略剪贴板权限异常
  }
}

function downloadChapter() {
  const text = getChapterText()
  if (!text) return
  const filename = `${currentBook.title} - ${displayTitle}.txt`.replace(/[\\/:*?"<>|]/g, '_')
  const blob = new Blob([`${currentBook.title}\n${displayTitle}\n\n${text}\n`], {
    type: 'text/plain;charset=utf-8',
  })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(link.href)
}

onBeforeUnmount(() => {
  if (copyTimer) clearTimeout(copyTimer)
  endLoading('reader')
})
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
        @failed="handleReaderFailed"
        @theme-change="handleThemeChange"
      />
    </div>

    <div v-if="!readerReady" class="reader-fallback">
      <nav class="reader-fallback-nav" aria-label="阅读导航">
        <NuxtLink :to="bookHref">← {{ currentBook.title }}</NuxtLink>
        <span>{{ displayTitle }}</span>
        <span v-if="!readerFailed" class="reader-fallback-status" aria-hidden="true">
          正在加载阅读器…
        </span>
        <span v-else class="reader-fallback-status" aria-hidden="true">
          阅读器加载失败，已显示静态正文
        </span>
      </nav>
      <article class="prose reader-fallback-content">
        <h1>{{ displayTitle }}</h1>
        <div v-html="content!.html" />
      </article>
    </div>

    <div v-if="readerReady" class="reader-tools" role="toolbar" aria-label="阅读工具">
      <button
        type="button"
        class="reader-tool-btn"
        :title="copied ? '已复制' : '复制本章'"
        :aria-label="copied ? '已复制' : '复制本章'"
        @click="copyChapter"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
        <span v-if="copied" class="reader-tool-feedback">已复制</span>
      </button>
      <button
        type="button"
        class="reader-tool-btn"
        title="下载本章"
        aria-label="下载本章"
        @click="downloadChapter"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 21h14" />
        </svg>
      </button>
      <a
        v-if="downloadUrl"
        class="reader-tool-btn"
        :href="downloadUrl"
        :download="`${currentBook.title}.txt`"
        title="下载全书"
        aria-label="下载全书"
        @click.prevent="downloadWholeBook"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 19.5V5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2.5Z" />
          <path d="M8 7h7M8 11h7" />
        </svg>
      </a>
    </div>
  </div>
</template>
