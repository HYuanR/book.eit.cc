<script setup lang="ts">
const props = defineProps<{
  book: {
    id?: string
    title: string
    author?: string
    cover?: string
  }
}>()

const hasCover = computed(() => Boolean(props.book.cover))
</script>

<template>
  <div class="book-cover" :class="{ 'book-cover--image': hasCover }">
    <img
      v-if="hasCover"
      :src="book.cover"
      :alt="`《${book.title}》封面`"
      loading="lazy"
      decoding="async"
    >
    <div
      v-else
      class="book-cover-fallback"
      role="img"
      :aria-label="`《${book.title}》封面`"
    >
      <span class="book-cover-fallback-title">{{ book.title }}</span>
      <span v-if="book.author" class="book-cover-fallback-author">{{ book.author }}</span>
    </div>
  </div>
</template>
