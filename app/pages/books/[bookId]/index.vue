<script setup lang="ts">
import type { BookManifest } from '~/composables/useBook'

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
        description: currentBook.description,
        url,
        inLanguage: config.site.lang,
      }),
    },
  ],
})

const chapterGroups = computed(() => {
  const groups: Array<{ part: string; chapters: BookManifest['chapters'] }> = []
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
        <p class="eyebrow">书籍</p>
        <h1>{{ currentBook.title }}</h1>
        <p v-if="currentBook.author" class="book-detail-author">{{ currentBook.author }} 著</p>

        <ul v-if="currentBook.tags?.length" class="tag-list" aria-label="书籍标签">
          <li v-for="tag in currentBook.tags" :key="tag" class="tag">{{ tag }}</li>
        </ul>

        <p class="book-detail-desc">{{ currentBook.description }}</p>

        <div class="book-detail-actions">
          <NuxtLink v-if="firstChapterHref" class="btn btn-primary" :to="firstChapterHref">
            {{ page.startReading }}
          </NuxtLink>
          <span class="book-detail-count">共 {{ currentBook.chapters.length }} 章</span>
        </div>
      </div>
    </section>

    <section v-if="currentBook.chapters.length" class="book-chapters">
      <h2>{{ page.chaptersTitle }}</h2>

      <div class="chapter-groups">
        <details
          v-for="group in chapterGroups"
          :key="group.part"
          class="chapter-group"
          :open="!group.part"
        >
          <summary class="chapter-group-summary">
            <span class="chapter-group-name">{{ group.part || page.chaptersTitle }}</span>
            <span class="chapter-group-count">{{ group.chapters.length }} 章</span>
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
            <li v-for="chapter in group.chapters" :key="chapter.slug">
              <NuxtLink :to="chapterHref(chapter.slug)">
                <span class="chapter-list-title">
                  <span v-if="chapter.label" class="chapter-list-label">{{ chapter.label }}</span>
                  <span>{{ chapter.title }}</span>
                </span>
              </NuxtLink>
            </li>
          </ol>
        </details>
      </div>
    </section>
  </div>
</template>
