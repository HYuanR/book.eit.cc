<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

interface BrowseResponse {
  category?: string
  tag?: string
  total: number
  page: number
  pageSize: number
  totalPages: number
  books: BookSummary[]
}

const props = defineProps<{
  kind: 'category' | 'tag'
  name: string
  page: number
}>()

const router = useRouter()
const keyword = ref('')
const label = computed(() => (props.kind === 'category' ? '分类' : '标签'))
const encodedName = computed(() => encodeURIComponent(props.name))
const basePath = computed(() => (props.kind === 'category'
  ? `/categories/${encodedName.value}/`
  : `/tags/${encodedName.value}/`))
const apiUrl = computed(() => (props.kind === 'category'
  ? `/api/categories/${encodedName.value}.json?page=${props.page}`
  : `/api/tags/${encodedName.value}.json?page=${props.page}`))

const { data } = await useFetch<BrowseResponse>(apiUrl.value)
if (!data.value) {
  throw createError({
    statusCode: 404,
    statusMessage: props.kind === 'category' ? 'Category Not Found' : 'Tag Not Found',
    fatal: true,
  })
}

function goSearch() {
  const query: Record<string, string> = {}
  const text = keyword.value.trim()
  if (text) query.q = text
  if (props.kind === 'category') query.category = props.name
  else query.tag = props.name
  router.push({ path: '/search/', query })
}

function pageLink(target: number) {
  return target <= 1 ? basePath.value : `${basePath.value}page/${target}/`
}

function filterLink() {
  return {
    path: '/search/',
    query: props.kind === 'category' ? { category: props.name } : { tag: props.name },
  }
}

const pagePath = computed(() => (props.page > 1 ? `${basePath.value}page/${props.page}/` : basePath.value))
const pageSuffix = computed(() => (props.page > 1 ? ` · 第 ${props.page} 页` : ''))

usePageSeo({
  title: `${props.name}${label.value}${pageSuffix.value}`,
  description: `书站「${props.name}」${label.value}下的全部书籍，按页浏览并可跳转高级搜索进行精确筛选。`,
  path: pagePath.value,
})
</script>

<template>
  <div class="browse-page">
    <header class="browse-header">
      <nav class="breadcrumb" aria-label="面包屑导航">
        <ol>
          <li><NuxtLink to="/">书库</NuxtLink></li>
          <li><NuxtLink :to="kind === 'category' ? '/categories/' : '/tags/'">{{ label }}</NuxtLink></li>
          <li aria-current="page">{{ name }}<template v-if="page > 1"> · 第 {{ page }} 页</template></li>
        </ol>
      </nav>
      <p class="eyebrow">{{ label }}</p>
      <h1>{{ name }}<template v-if="page > 1"> · 第 {{ page }} 页</template></h1>
      <p class="browse-lead">
        共 {{ data.total }} 部书籍 · 第 {{ data.page }} / {{ data.totalPages }} 页
      </p>
    </header>

    <div class="browse-tools">
      <form class="search-field" role="search" @submit.prevent="goSearch">
        <label class="visually-hidden" :for="`browse-search-${kind}-${page}`">搜索{{ label }}内书籍</label>
        <input
          :id="`browse-search-${kind}-${page}`"
          v-model="keyword"
          class="search-input"
          type="search"
          :placeholder="`在「${name}」中搜索（回车跳转高级搜索）`"
          autocomplete="off"
        >
      </form>
      <NuxtLink class="browse-more-link" :to="filterLink()">
        在高级搜索中筛选 →
      </NuxtLink>
    </div>

    <section v-if="data.books.length" class="book-grid" :aria-label="`${label}书籍`">
      <BookCard v-for="book in data.books" :key="book.id" :book="book" />
    </section>
    <p v-else class="empty-state browse-empty">没有找到匹配的书籍。</p>

    <PaginationNav
      :current-page="data.page"
      :total-pages="data.totalPages"
      :link-for="pageLink"
    />
  </div>
</template>
