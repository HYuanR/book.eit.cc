<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

interface LibraryPageData {
  page: number
  pageSize: number
  total: number
  totalPages: number
  books: BookSummary[]
}

const route = useRoute()
const config = useResources()
const pageConfig = config.pages.library
const pageNumber = Number(String(route.params.page))
if (!Number.isInteger(pageNumber) || pageNumber < 2) {
  throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
}

const { data } = await useFetch<LibraryPageData>(`/api/books-page/${pageNumber}.json`)
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
}
const library = data.value
const pagePath = `/page/${pageNumber}/`

const { url } = usePageSeo({
  title: `${pageConfig.title} · 第 ${pageNumber} 页`,
  description: `${pageConfig.description} 第 ${pageNumber} 页（共 ${library.total} 部）。`,
  path: pagePath,
})

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${pageConfig.heading} · 第 ${pageNumber} 页`,
        description: pageConfig.description,
        url,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: library.total,
          itemListElement: library.books.map((book, index) => ({
            '@type': 'ListItem',
            position: (pageNumber - 1) * library.pageSize + index + 1,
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
  <LibraryBrowser
    :books="library.books"
    :total="library.total"
    :current-page="library.page"
    :total-pages="library.totalPages"
  />
</template>
