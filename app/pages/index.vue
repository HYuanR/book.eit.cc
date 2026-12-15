<script setup lang="ts">
const config = useResources()
const page = config.pages.home

const { url } = usePageSeo({
  title: config.site.name,
  description: config.site.description,
  path: '/',
})

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: config.site.name,
        url,
        inLanguage: config.site.lang,
      }),
    },
  ],
})
</script>

<template>
  <div>
    <h1>{{ config.site.name }}</h1>
    <p>{{ page.intro }}</p>
    <p><NuxtLink to="/chapter/">{{ page.cta }} →</NuxtLink></p>
  </div>
</template>
