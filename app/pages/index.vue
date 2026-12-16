<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

interface LibraryPageData {
  page: number
  pageSize: number
  total: number
  totalPages: number
  books: BookSummary[]
}

const config = useResources()
const page = config.pages.library

const { data } = await useFetch<LibraryPageData>('/api/books-page/1.json')
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Library Not Found', fatal: true })
}
const library = data.value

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
          numberOfItems: library.total,
          itemListElement: library.books.map((book, index) => ({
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
  <LibraryBrowser
    :books="library.books"
    :total="library.total"
    :current-page="library.page"
    :total-pages="library.totalPages"
  />
</template>
