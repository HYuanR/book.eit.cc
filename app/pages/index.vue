<script setup lang="ts">
const config = useResources()
const page = config.pages.home

const { url } = usePageSeo({
  title: config.book.title,
  description: config.book.description,
  path: '/',
})

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Book',
        name: config.book.title,
        author: {
          '@type': 'Person',
          name: config.book.author,
        },
        description: config.book.description,
        url,
        inLanguage: config.site.lang,
      }),
    },
  ],
})
</script>

<template>
  <div>
    <h1>{{ config.book.title }}</h1>
    <p>{{ page.intro }}</p>
    <p><NuxtLink to="/chapter/">{{ page.cta }} →</NuxtLink></p>
  </div>
</template>
