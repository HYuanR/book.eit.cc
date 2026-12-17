<script setup lang="ts">
definePageMeta({
  key: (route) => route.fullPath,
})
const route = useRoute()
const tag = decodeURIComponent(String(route.params.tag))
</script>

<template>
  <BrowseBookList kind="tag" :name="tag" :page="1" />
</template>
