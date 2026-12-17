<script setup lang="ts">
definePageMeta({
  key: (route) => route.fullPath,
})
const route = useRoute()
const category = decodeURIComponent(String(route.params.category))
</script>

<template>
  <BrowseBookList kind="category" :name="category" :page="1" />
</template>
