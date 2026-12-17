<script setup lang="ts">
definePageMeta({
  key: (route) => route.fullPath,
})
const route = useRoute()
const category = decodeURIComponent(String(route.params.category))
const page = Number(String(route.params.page))
if (!Number.isInteger(page) || page < 2) {
  throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
}
</script>

<template>
  <BrowseBookList kind="category" :name="category" :page="page" />
</template>
