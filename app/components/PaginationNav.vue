<script setup lang="ts">
const props = defineProps<{
  currentPage: number
  totalPages: number
  linkFor?: (page: number) => string
}>()

const emit = defineEmits<{
  change: [page: number]
}>()

const router = useRouter()
const jumpPage = ref('')

function jumpToPage() {
  const target = Number.parseInt(String(jumpPage.value).trim(), 10)
  if (!Number.isFinite(target) || target < 1 || target > props.totalPages) {
    jumpPage.value = ''
    return
  }
  jumpPage.value = ''
  if (target === props.currentPage) return
  if (props.linkFor) router.push(props.linkFor(target))
  else emit('change', target)
}

const items = computed<Array<number | 'ellipsis'>>(() => {
  const total = Math.max(1, props.totalPages)
  const current = Math.min(Math.max(1, props.currentPage), total)
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const pages = new Set<number>([1, total, current - 1, current, current + 1])
  if (current <= 3) [2, 3, 4].forEach((page) => pages.add(page))
  if (current >= total - 2) [total - 3, total - 2, total - 1].forEach((page) => pages.add(page))
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b)
  const result: Array<number | 'ellipsis'> = []
  let previous = 0
  for (const page of sorted) {
    if (previous && page - previous > 1) result.push('ellipsis')
    result.push(page)
    previous = page
  }
  return result
})

function go(page: number) {
  if (page < 1 || page > props.totalPages || page === props.currentPage) return
  emit('change', page)
}
</script>

<template>
  <nav v-if="totalPages > 1" class="pagination" aria-label="分页导航">
    <template v-if="linkFor">
      <NuxtLink
        v-if="currentPage > 1"
        class="pagination-btn"
        :to="linkFor(currentPage - 1)"
        rel="prev"
      >
        上一页
      </NuxtLink>
      <span v-else class="pagination-btn is-disabled" aria-disabled="true">上一页</span>

      <template v-for="(item, index) in items" :key="`${item}-${index}`">
        <span v-if="item === 'ellipsis'" class="pagination-ellipsis" aria-hidden="true">…</span>
        <NuxtLink
          v-else
          class="pagination-btn pagination-number"
          :class="{ 'is-active': item === currentPage }"
          :to="linkFor(item)"
          :aria-current="item === currentPage ? 'page' : undefined"
        >
          {{ item }}
        </NuxtLink>
      </template>

      <NuxtLink
        v-if="currentPage < totalPages"
        class="pagination-btn"
        :to="linkFor(currentPage + 1)"
        rel="next"
      >
        下一页
      </NuxtLink>
      <span v-else class="pagination-btn is-disabled" aria-disabled="true">下一页</span>
    </template>

    <template v-else>
      <button type="button" class="pagination-btn" :disabled="currentPage <= 1" @click="go(currentPage - 1)">
        上一页
      </button>
      <template v-for="(item, index) in items" :key="`${item}-${index}`">
        <span v-if="item === 'ellipsis'" class="pagination-ellipsis" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          class="pagination-btn pagination-number"
          :class="{ 'is-active': item === currentPage }"
          :aria-current="item === currentPage ? 'page' : undefined"
          @click="go(item)"
        >
          {{ item }}
        </button>
      </template>
      <button type="button" class="pagination-btn" :disabled="currentPage >= totalPages" @click="go(currentPage + 1)">
        下一页
      </button>
    </template>

    <span class="pagination-summary">第 {{ currentPage }} / {{ totalPages }} 页</span>

    <form class="pagination-jump" @submit.prevent="jumpToPage">
      <label class="visually-hidden" for="pagination-jump-input">跳转到页码</label>
      <input
        id="pagination-jump-input"
        v-model="jumpPage"
        class="pagination-jump-input"
        type="number"
        inputmode="numeric"
        min="1"
        :max="totalPages"
        placeholder="页码"
        aria-label="跳转到页码"
      >
      <button type="submit" class="pagination-btn pagination-jump-btn">跳转</button>
    </form>
  </nav>
</template>
