<script setup lang="ts">
definePageMeta({
  key: (route) => route.fullPath,
})
const route = useRoute()
const tag = decodeURIComponent(String(route.params.tag))
const page = Number(String(route.params.page))
if (!Number.isInteger(page) || page < 2) {
  throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
}
</script>

<template>
  <BrowseBookList kind="tag" :name="tag" :page="page" />
</template>
