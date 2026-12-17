<script setup lang="ts">
import type { BookManifest } from '~/composables/useBook'
import { formatChapterCount } from '~/composables/useBook'
import { resolveChapterSourceUrl } from '~/utils/chapterContent'
import { downloadRemoteFile } from '~/utils/download'
import { trackUmamiEvent } from '~/utils/analytics'

const route = useRoute()
const config = useResources()
const bookId = String(route.params.bookId)

const { data: book } = await useFetch<BookManifest>(`/api/books/${bookId}.json`)
if (!book.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Book Not Found',
    fatal: true,
  })
}

const currentBook = book.value
const page = config.pages.book

const chapterHref = (slug: string) => `/books/${currentBook.id}/${slug}/`
const chapterSourceHref = (slug: string) => resolveChapterSourceUrl(currentBook, slug)
const chapterTitle = (chapter: BookManifest['chapters'][number]) =>
  chapter.label ? `${chapter.label} ${chapter.title}` : chapter.title
const firstChapter = currentBook.chapters[0]
const firstChapterHref = firstChapter ? chapterHref(firstChapter.slug) : null

const { url } = usePageSeo({
  title: currentBook.title,
  description: currentBook.description,
  path: `/books/${currentBook.id}/`,
})

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Book',
        name: currentBook.title,
        author: {
          '@type': 'Person',
          name: currentBook.author,
        },
        ...(currentBook.translator
          ? { translator: { '@type': 'Person', name: currentBook.translator } }
          : {}),
        description: currentBook.description,
        url,
        inLanguage: config.site.lang,
      }),
    },
  ],
})

interface ChapterGroup {
  part: string
  chapters: BookManifest['chapters']
}

const chapterGroups = computed<ChapterGroup[]>(() => {
  const groups: ChapterGroup[] = []
  for (const chapter of book.value?.chapters ?? []) {
    const part = chapter.part ?? ''
    const lastGroup = groups.at(-1)
    if (lastGroup && lastGroup.part === part) {
      lastGroup.chapters.push(chapter)
    } else {
      groups.push({ part, chapters: [chapter] })
    }
  }
  return groups
})

// 仅保存在当前页面内存中，不写入 localStorage / sessionStorage，刷新后自动恢复默认数量
const MOBILE_PREVIEW_COUNT = 8
const DESKTOP_PREVIEW_COUNT = 16
const LOAD_MORE_STEP = 16
const visibleCounts = reactive<Record<string, number>>({})
const isNarrowScreen = ref(false)

let narrowMediaQuery: MediaQueryList | null = null
function handleNarrowChange(event: MediaQueryListEvent) {
  isNarrowScreen.value = event.matches
}

onMounted(() => {
  narrowMediaQuery = window.matchMedia('(max-width: 40rem)')
  isNarrowScreen.value = narrowMediaQuery.matches
  narrowMediaQuery.addEventListener('change', handleNarrowChange)
  trackUmamiEvent('book_view', {
    book: currentBook.title,
    bookId: currentBook.id,
    category: currentBook.category || '',
  })
})

function trackStartReading() {
  trackUmamiEvent('start_read', {
    book: currentBook.title,
    bookId: currentBook.id,
  })
}

onBeforeUnmount(() => {
  narrowMediaQuery?.removeEventListener('change', handleNarrowChange)
})

const previewCount = computed(() =>
  isNarrowScreen.value ? MOBILE_PREVIEW_COUNT : DESKTOP_PREVIEW_COUNT,
)

function groupKey(group: ChapterGroup) {
  return group.part || '__default__'
}

function getVisibleCount(group: ChapterGroup) {
  return visibleCounts[groupKey(group)] ?? previewCount.value
}

function visibleChapters(group: ChapterGroup) {
  return group.chapters.slice(0, getVisibleCount(group))
}

function hasMoreChapters(group: ChapterGroup) {
  return getVisibleCount(group) < group.chapters.length
}

function remainingChapters(group: ChapterGroup) {
  return Math.max(group.chapters.length - getVisibleCount(group), 0)
}

function loadMoreChapters(group: ChapterGroup) {
  const key = groupKey(group)
  visibleCounts[key] = getVisibleCount(group) + LOAD_MORE_STEP
}

const downloadUrl = computed(() => currentBook.downloadUrl || '')
async function downloadWholeBook() {
  if (!downloadUrl.value) return
  trackUmamiEvent('download_book', {
    book: currentBook.title,
    bookId: currentBook.id,
  })
  await downloadRemoteFile(downloadUrl.value, `${currentBook.title}.txt`)
}
</script>

<template>
  <div class="book-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <ol>
        <li><NuxtLink to="/">书库</NuxtLink></li>
        <li aria-current="page">{{ currentBook.title }}</li>
      </ol>
    </nav>

    <section class="book-detail">
      <div class="book-detail-cover">
        <BookCover :book="currentBook" />
      </div>

      <div class="book-detail-info">
        <p class="eyebrow">
          <NuxtLink
            v-if="currentBook.category"
            :to="`/categories/${encodeURIComponent(currentBook.category)}/`"
          >
            {{ currentBook.category }}
          </NuxtLink>
          <span v-else>书籍</span>
          <template v-if="currentBook.year">
            <span class="eyebrow-sep">·</span>
            <span>{{ currentBook.year }}</span>
          </template>
        </p>
        <h1>{{ currentBook.title }}</h1>
        <p v-if="currentBook.author" class="book-detail-author">
          {{ currentBook.author }}{{ currentBook.authorRole ? ` ${currentBook.authorRole}` : ' 著' }}
          <template v-if="currentBook.translator">
            <span class="eyebrow-sep">·</span>
            {{ currentBook.translator }} 译
          </template>
          <span v-if="currentBook.rating" class="book-detail-rating">★ {{ currentBook.rating.toFixed(1) }}</span>
        </p>

        <ul v-if="currentBook.tags?.length" class="tag-list" aria-label="书籍标签">
          <li v-for="tag in currentBook.tags" :key="tag">
            <NuxtLink class="tag" :to="`/tags/${encodeURIComponent(tag)}/`">{{ tag }}</NuxtLink>
          </li>
        </ul>

        <p class="book-detail-desc">{{ currentBook.description }}</p>

        <div class="book-detail-actions">
          <NuxtLink
            v-if="firstChapter && firstChapterHref"
            class="btn btn-primary"
            :to="firstChapterHref"
            :data-source-url="chapterSourceHref(firstChapter.slug)"
            :data-chapter-title="chapterTitle(firstChapter)"
            :data-book-title="currentBook.title"
            :data-book-href="`/books/${currentBook.id}/`"
            @click="trackStartReading"
          >
            {{ page.startReading }}
          </NuxtLink>
          <a
            v-if="downloadUrl"
            class="btn"
            :href="downloadUrl"
            :download="`${currentBook.title}.txt`"
            @click.prevent="downloadWholeBook"
          >
            下载全书
          </a>
          <span class="book-detail-count">
            {{ currentBook.chapters.length <= 1 ? '全文' : `共 ${currentBook.chapters.length} 章` }}<template v-if="currentBook.language === 'en'"> · 英文</template>
          </span>
        </div>
      </div>
    </section>

    <section v-if="currentBook.chapters.length" class="book-chapters">
      <h2>{{ currentBook.chapters.length <= 1 ? '全文' : page.chaptersTitle }}</h2>

      <div class="chapter-groups">
        <details
          v-for="group in chapterGroups"
          :key="group.part"
          class="chapter-group"
          :open="!group.part"
        >
          <summary class="chapter-group-summary">
            <span class="chapter-group-name">{{ group.part || (currentBook.chapters.length <= 1 ? '全文' : page.chaptersTitle) }}</span>
            <span v-if="group.chapters.length > 1" class="chapter-group-count">{{ formatChapterCount(group.chapters.length) }}</span>
            <svg
              class="chapter-group-chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <ol class="chapter-list">
            <li v-for="chapter in visibleChapters(group)" :key="chapter.slug">
              <NuxtLink
                :to="chapterHref(chapter.slug)"
                :data-source-url="chapterSourceHref(chapter.slug)"
                :data-chapter-title="chapterTitle(chapter)"
                :data-book-title="currentBook.title"
                :data-book-href="`/books/${currentBook.id}/`"
              >
                <span class="chapter-list-title">
                  <span v-if="chapter.label" class="chapter-list-label">{{ chapter.label }}</span>
                  <span v-if="!(currentBook.chapters.length <= 1 && chapter.title === '正文')">{{ chapter.title }}</span>
                </span>
              </NuxtLink>
            </li>
          </ol>

          <div v-if="hasMoreChapters(group)" class="chapter-load-more">
            <button
              type="button"
              class="load-more-btn"
              :aria-label="`加载更多章节，剩余 ${remainingChapters(group)} 章`"
              @click="loadMoreChapters(group)"
            >
              <span>加载更多</span>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </div>
        </details>
      </div>
    </section>
  </div>
</template>
