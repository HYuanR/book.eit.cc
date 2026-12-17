<script setup lang="ts">
import type { BookManifest } from '~/composables/useBook'
import type { RuntimeChapterContent } from '~/utils/chapterContent'
import { fetchChapterContent, resolveChapterSourceUrl } from '~/utils/chapterContent'
import { CHAPTER_EARLY_BOOT_SCRIPT } from '~/utils/chapterBoot'
import { downloadBookAsTxt } from '~/utils/download'
import { trackUmamiEvent } from '~/utils/analytics'

definePageMeta({
  layout: false,
  // 章节之间通过 SPA 切换时强制重建页面组件，确保路由参数与阅读器状态正确更新
  key: (route) => route.fullPath,
})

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

onMounted(() => {
  trackUmamiEvent('chapter_view', {
    book: currentBook.title,
    bookId: currentBook.id,
    chapter: displayTitle,
  })
})

const { book: bookMeta, books } = useBookCatalog(currentBook)
const { theme, setTheme } = useTheme()
const bookHref = `/books/${currentBook.id}/`
const pagePath = `/books/${currentBook.id}/${currentChapter.slug}/`
const chapterSourceUrl = resolveChapterSourceUrl(currentBook, currentChapter.slug)

const { url } = usePageSeo({
  title: displayTitle,
  description: currentChapter.description ?? currentBook.description,
  path: pagePath,
})

useHead({
  bodyAttrs: {
    'data-chapter-source': chapterSourceUrl,
    'data-chapter-title': displayTitle,
    'data-book-href': bookHref,
    'data-book-title': currentBook.title,
  },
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
    {
      key: 'chapter-early-boot',
      type: 'text/javascript',
      tagPosition: 'bodyClose',
      innerHTML: CHAPTER_EARLY_BOOT_SCRIPT,
    },
  ],
})

const chapterContent = ref<RuntimeChapterContent | null>(null)
const partialHtml = ref('')
const contentProgress = ref<{ loaded: number; total: number | null }>({ loaded: 0, total: null })
const contentLoading = ref(true)
const contentError = ref(false)
const readerReady = ref(false)
const readerFailed = ref(false)
const readerKey = ref(0)
const copied = ref(false)
const { begin: beginLoading, end: endLoading } = useTopLoading()
let copyTimer: ReturnType<typeof setTimeout> | null = null

const canDownload = computed(() => currentBook.chapters.length > 0)
const searchQuery = computed(() => String(route.query.q ?? '').trim())
let searchHitTimer: ReturnType<typeof setTimeout> | null = null

function clearSearchHitMarks() {
  document.querySelectorAll('.reader-search-hit').forEach((el) => el.classList.remove('reader-search-hit'))
}

function locateSearchHit() {
  const keyword = searchQuery.value
  if (!keyword) return
  const root = document.querySelector('.zreader-island article') || document.querySelector('.reader-partial-content')
  if (!root) return
  clearSearchHitMarks()
  const tokens = keyword.toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return
  const blocks = Array.from(root.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,td,th,figcaption'))
    .filter((el) => (el.textContent || '').trim().length > 0)
  let target: Element | null = null
  let fallbackTarget: Element | null = null
  for (const el of blocks) {
    const text = (el.textContent || '').toLowerCase()
    if (tokens.every((token) => text.includes(token))) {
      target = el
      break
    }
    if (!fallbackTarget && tokens.some((token) => text.includes(token))) {
      fallbackTarget = el
    }
  }
  target = target || fallbackTarget
  if (!target) return
  target.classList.add('reader-search-hit')
  target.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function scheduleLocateSearchHit(delay = 100) {
  if (searchHitTimer) clearTimeout(searchHitTimer)
  if (!searchQuery.value) return
  searchHitTimer = setTimeout(() => {
    searchHitTimer = null
    locateSearchHit()
  }, delay)
}

watch(readerReady, (ready) => {
  if (ready) scheduleLocateSearchHit(140)
})

watch([contentLoading, readerFailed], ([loading, failed]) => {
  if (!loading && !readerReady.value && (failed || partialHtml.value)) {
    scheduleLocateSearchHit(60)
  }
})

const contentProgressLabel = computed(() => {
  const { loaded, total } = contentProgress.value
  if (loaded <= 0) return ''
  if (total && total > 0) return `${Math.min(100, Math.round((loaded / total) * 100))}%`
  return `${Math.max(1, Math.ceil(loaded / 1024))} KB`
})

function handleReaderFailed() {
  readerFailed.value = true
}

function closeEarlyReader() {
  if (typeof window === 'undefined') return
  const boot = window.__chapterBoot
  // 旧章节卸载时不要关闭新章节已经启动的流式浮层
  if (boot?.url && boot.url !== chapterSourceUrl) return
  const overlay = document.getElementById('chapter-early-reader')
  const scrollTop = overlay instanceof HTMLElement ? overlay.scrollTop : 0
  if (overlay) overlay.remove()
  boot?.close?.()
  if (scrollTop > 0) window.scrollTo(0, scrollTop)
}

async function loadChapterContent() {
  contentLoading.value = true
  contentError.value = false
  readerReady.value = false
  readerFailed.value = false
  chapterContent.value = null
  partialHtml.value = ''
  contentProgress.value = { loaded: 0, total: null }
  readerKey.value += 1
  beginLoading('reader')
  try {
    // 正文不进入书站构建产物，打开章节时流式向资源站请求 Markdown 并逐块渲染
    chapterContent.value = await fetchChapterContent(currentBook, currentChapter.slug, {
      onPartial: (html, info) => {
        if (readerReady.value) return
        partialHtml.value = html
        contentProgress.value = info
        if (html) nextTick(() => closeEarlyReader())
      },
    })
  } catch (error) {
    console.error('[Chapter] 章节正文加载失败', error)
    contentError.value = true
    closeEarlyReader()
    endLoading('reader')
  } finally {
    contentLoading.value = false
  }
}

function retryLoad() {
  closeEarlyReader()
  loadChapterContent()
}

async function downloadWholeBook() {
  if (!canDownload.value) return
  trackUmamiEvent('download_book', {
    book: currentBook.title,
    bookId: currentBook.id,
  })
  await downloadBookAsTxt(currentBook, (slug) => resolveChapterSourceUrl(currentBook, slug))
}

onMounted(() => {
  // 阅读器运行时与正文流式请求并行加载，正文一到就先显示
  void Promise.allSettled([
    import('zreader/styles.css'),
    import('react-dom/client'),
    import('zreader/react'),
  ])
  loadChapterContent()
})

watch([readerReady, readerFailed], ([ready, failed]) => {
  if (ready || failed) {
    closeEarlyReader()
    endLoading('reader')
  }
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
  if (searchHitTimer) clearTimeout(searchHitTimer)
  closeEarlyReader()
  endLoading('reader')
})
</script>

<template>
  <div class="reader-page">
    <div v-if="chapterContent" v-show="readerReady" class="zreader-host">
      <ReaderIsland
        :key="readerKey"
        :books="books"
        :book-id="bookMeta.id"
        :chapter-id="currentChapter.slug"
        :html="chapterContent.html"
        :toc="chapterContent.toc"
        :content-hash="chapterContent.contentHash"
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
        <span v-if="contentError || readerFailed" class="reader-fallback-status" aria-live="polite">
          正文加载失败
        </span>
        <span v-else-if="contentLoading" class="reader-fallback-status" aria-hidden="true">
          正在加载正文…<template v-if="contentProgressLabel"> {{ contentProgressLabel }}</template>
        </span>
        <span v-else class="reader-fallback-status" aria-hidden="true">
          正在加载阅读器…
        </span>
      </nav>
      <article class="prose reader-fallback-content">
        <h1>{{ displayTitle }}</h1>
        <p v-if="contentError || readerFailed" class="reader-fallback-error" role="alert">
          无法从资源站加载本章正文，请检查网络后重试。
          <button type="button" class="btn" @click="retryLoad">重试</button>
        </p>
        <div v-if="partialHtml" class="reader-partial-content" v-html="partialHtml" />
        <p v-else-if="!contentError && !readerFailed" class="reader-fallback-loading">
          正在从资源站加载本章内容…
        </p>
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
        v-if="canDownload"
        class="reader-tool-btn"
        href="#"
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
