<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'
import { formatChapterCount } from '~/composables/useBook'

defineProps<{
  book: BookSummary
}>()
</script>

<template>
  <article class="book-card">
    <NuxtLink class="book-card-link" :to="`/books/${book.id}/`">
      <BookCover :book="book" />
      <div class="book-card-body">
        <h2 class="book-card-title">{{ book.title }}</h2>
        <p class="book-card-author">{{ book.author }}</p>
        <p class="book-card-desc">{{ book.description }}</p>
        <div class="book-card-meta">
          <span>{{ formatChapterCount(book.chapterCount) }}</span>
          <span v-if="book.category" class="tag">{{ book.category }}</span>
          <span v-for="tag in (book.tags ?? []).slice(0, 2)" :key="tag" class="tag">
            {{ tag }}
          </span>
          <span v-if="book.rating" class="book-card-rating">★ {{ book.rating.toFixed(1) }}</span>
        </div>
      </div>
    </NuxtLink>
  </article>
</template>
