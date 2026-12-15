<script setup lang="ts">
import type { BookSummary } from '~/composables/useBook'

interface SearchEntry {
  bookId: string
  bookTitle: string
  author: string
  category: string
  tags: string[]
  year: string
  rating: number | null
  language: string
  slug: string
  title: string
  label: string
  part: string
  description: string
  highlights: string[]
  content: string
  comments: string[]
}

type SearchMode = 'fuzzy' | 'exact' | 'deep'

const route = useRoute()
const config = useResources()

const searchModes: Array<{ value: SearchMode; label: string; hint: string }> = [
  { value: 'fuzzy', label: '模糊搜索', hint: '按章节标题进行模糊匹配' },
  { value: 'exact', label: '精确搜索', hint: '匹配章节标题、简介与精选内容' },
  { value: 'deep', label: '深度搜索', hint: '扫描标题、简介、精选内容与全文（预留评论检索）' },
]

const { data: books } = await useFetch<BookSummary[]>('/api/books.json')
const bookList = computed(() => books.value ?? [])

const initialMode = String(route.query.mode ?? 'fuzzy')
const query = ref(String(route.query.q ?? ''))
const mode = ref<SearchMode>(
  initialMode === 'exact' || initialMode === 'deep' ? initialMode : 'fuzzy',
)
const filters = reactive({
  category: String(route.query.category ?? ''),
  author: String(route.query.author ?? ''),
  tag: String(route.query.tag ?? ''),
  year: String(route.query.year ?? ''),
  minRating: Number(route.query.minRating ?? 0),
  language: String(route.query.language ?? ''),
})

const index = ref<SearchEntry[] | null>(null)
const loading = ref(false)
const loadError = ref(false)
let loadPromise: Promise<void> | null = null

async function ensureIndex() {
  if (index.value) return
  if (loadPromise) return loadPromise
  loading.value = true
  loadError.value = false
  loadPromise = (async () => {
    try {
      const res = await fetch('/api/search-index.json')
      if (!res.ok) throw new Error(String(res.status))
      index.value = (await res.json()) as SearchEntry[]
    } catch {
      loadError.value = true
      loadPromise = null
    } finally {
      loading.value = false
    }
  })()
  return loadPromise
}

watch(
  query,
  (value) => {
    if (value.trim()) ensureIndex()
  },
  { immediate: true },
)

const categories = computed(() =>
  [...new Set(bookList.value.map((b) => b.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN')),
)
const authors = computed(() =>
  [...new Set(bookList.value.flatMap((b) => b.author.split(/[、,，]/).map((a) => a.trim()).filter(Boolean)))]
    .sort((a, b) => a.localeCompare(b, 'zh-CN')),
)
const tags = computed(() =>
  [...new Set(bookList.value.flatMap((b) => b.tags ?? []))].sort((a, b) => a.localeCompare(b, 'zh-CN')),
)
const years = computed(() =>
  [...new Set(bookList.value.map((b) => b.year).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN')),
)
const minRatingOptions = [4.5, 4.7, 4.8, 4.9]

const hasActiveFilters = computed(() =>
  Boolean(
    filters.category
    || filters.author
    || filters.tag
    || filters.year
    || filters.minRating
    || filters.language,
  ),
)

function resetFilters() {
  filters.category = ''
  filters.author = ''
  filters.tag = ''
  filters.year = ''
  filters.minRating = 0
  filters.language = ''
}

function fuzzyTitle(title: string, keyword: string) {
  const text = title.toLowerCase().replace(/\s+/g, '')
  const key = keyword.toLowerCase().replace(/\s+/g, '')
  if (!key) return false
  if (text.includes(key)) return true
  let i = 0
  for (const ch of text) {
    if (ch === key[i]) i += 1
    if (i === key.length) return true
  }
  return false
}

function matchesFilters(entry: SearchEntry) {
  if (filters.category && entry.category !== filters.category) return false
  if (filters.author && !entry.author.includes(filters.author)) return false
  if (filters.tag && !(entry.tags ?? []).includes(filters.tag)) return false
  if (filters.year && entry.year !== filters.year) return false
  if (filters.minRating && (entry.rating ?? 0) < filters.minRating) return false
  if (filters.language && entry.language !== filters.language) return false
  return true
}

function matchesQuery(entry: SearchEntry, keyword: string) {
  const tokens = keyword.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return false

  if (mode.value === 'fuzzy') {
    return tokens.every((token) => fuzzyTitle(entry.title, token))
  }

  if (mode.value === 'exact') {
    const haystack = [entry.title, entry.description, ...(entry.highlights ?? [])].join(' ').toLowerCase()
    return tokens.every((token) => haystack.includes(token))
  }

  const haystack = [
    entry.title,
    entry.description,
    ...(entry.highlights ?? []),
    entry.content,
    ...(entry.comments ?? []),
  ].join(' ').toLowerCase()
  return tokens.every((token) => haystack.includes(token))
}

const results = computed(() => {
  const keyword = query.value.trim()
  if (!keyword || !index.value) return []
  return index.value.filter((entry) => matchesFilters(entry) && matchesQuery(entry, keyword))
})

const visibleLimit = ref(30)
watch([query, mode, filters], () => { visibleLimit.value = 30 })
const visibleResults = computed(() => results.value.slice(0, visibleLimit.value))

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch] ?? ch))
}

function highlight(value: string) {
  const tokens = query.value.trim().split(/\s+/).filter(Boolean)
    .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const safe = escapeHtml(value)
  if (!tokens.length) return safe
  return safe.replace(new RegExp(`(${tokens.join('|')})`, 'gi'), '<mark>$1</mark>')
}

function snippetFor(entry: SearchEntry) {
  const tokens = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (mode.value === 'deep' && entry.content) {
    const lower = entry.content.toLowerCase()
    let hit = -1
    for (const token of tokens) {
      const pos = lower.indexOf(token)
      if (pos >= 0 && (hit < 0 || pos < hit)) hit = pos
    }
    if (hit >= 0) {
      const start = Math.max(0, hit - 36)
      const end = Math.min(entry.content.length, hit + 90)
      return `${start > 0 ? '…' : ''}${entry.content.slice(start, end)}${end < entry.content.length ? '…' : ''}`
    }
  }
  if (mode.value === 'exact') {
    const featured = [entry.description, ...(entry.highlights ?? [])]
      .find((text) => tokens.some((token) => text.toLowerCase().includes(token)))
    if (featured) return featured
  }
  return entry.description || entry.content.slice(0, 120)
}

usePageSeo({
  title: '搜索',
  description: '搜索书站全部书籍与章节，支持模糊搜索、精确搜索、深度搜索，以及分类、作者、标签、年代、评分筛选。',
  path: '/search/',
})
</script>

<template>
  <div class="search-page">
    <header class="browse-header">
      <p class="eyebrow">{{ config.site.name }} · 搜索</p>
      <h1>搜索书库</h1>
      <p class="browse-lead">支持按章节标题、简介、精选内容与全文检索，并可按分类、作者、标签、年代、评分精确筛选。</p>
    </header>

    <section class="search-panel" aria-label="搜索条件">
      <div class="search-box">
        <label class="visually-hidden" for="site-search-input">搜索关键词</label>
        <input
          id="site-search-input"
          v-model="query"
          class="search-input-lg"
          type="search"
          placeholder="输入书名、章节名、作者或正文关键词"
          autocomplete="off"
        >
        <div class="search-modes" role="group" aria-label="搜索模式">
          <button
            v-for="item in searchModes"
            :key="item.value"
            type="button"
            class="search-mode-btn"
            :class="{ 'is-active': mode === item.value }"
            :aria-pressed="mode === item.value"
            :title="item.hint"
            @click="mode = item.value"
          >
            {{ item.label }}
          </button>
        </div>
      </div>
      <p class="search-mode-hint">{{ searchModes.find((item) => item.value === mode)?.hint }}</p>

      <div class="search-filters">
        <label class="filter-field">
          <span>分类</span>
          <select v-model="filters.category">
            <option value="">全部分类</option>
            <option v-for="item in categories" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
        <label class="filter-field">
          <span>作者</span>
          <select v-model="filters.author">
            <option value="">全部作者</option>
            <option v-for="item in authors" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
        <label class="filter-field">
          <span>标签</span>
          <select v-model="filters.tag">
            <option value="">全部标签</option>
            <option v-for="item in tags" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
        <label class="filter-field">
          <span>年代</span>
          <select v-model="filters.year">
            <option value="">全部年代</option>
            <option v-for="item in years" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
        <label class="filter-field">
          <span>评分</span>
          <select v-model.number="filters.minRating">
            <option :value="0">全部评分</option>
            <option v-for="item in minRatingOptions" :key="item" :value="item">{{ item }} 分以上</option>
          </select>
        </label>
        <label class="filter-field">
          <span>语言</span>
          <select v-model="filters.language">
            <option value="">全部语言</option>
            <option value="zh-CN">中文</option>
            <option value="en">English</option>
          </select>
        </label>
        <button
          v-if="hasActiveFilters"
          type="button"
          class="filter-reset"
          @click="resetFilters"
        >
          重置筛选
        </button>
      </div>
    </section>

    <section v-if="!query.trim()" class="search-empty">
      <p class="empty-state">输入关键词开始搜索。也可以直接浏览：</p>
      <div class="search-quick-links">
        <NuxtLink class="tag" to="/categories/">按分类浏览</NuxtLink>
        <NuxtLink class="tag" to="/tags/">按标签浏览</NuxtLink>
        <NuxtLink class="tag" to="/">全部书籍</NuxtLink>
      </div>
    </section>

    <section v-else-if="loading" class="search-loading" aria-live="polite">
      <span class="loading-spinner" aria-hidden="true" />
      <span>正在加载搜索索引…</span>
    </section>

    <section v-else-if="loadError" class="search-empty">
      <p class="empty-state">搜索索引加载失败。</p>
      <button type="button" class="btn" @click="ensureIndex">重试</button>
    </section>

    <template v-else>
      <div class="search-meta">
        <span>共找到 <strong>{{ results.length }}</strong> 条章节结果</span>
        <span v-if="results.length > visibleResults.length">当前显示前 {{ visibleResults.length }} 条</span>
      </div>

      <section v-if="visibleResults.length" class="search-results" aria-label="搜索结果">
        <article v-for="entry in visibleResults" :key="`${entry.bookId}-${entry.slug}`" class="search-result">
          <h2 class="search-result-title">
            <NuxtLink :to="`/books/${entry.bookId}/${entry.slug}/`">
              <span v-if="entry.label" class="chapter-list-label">{{ entry.label }}</span>
              <span v-html="highlight(entry.title)" />
            </NuxtLink>
          </h2>
          <p class="search-result-meta">
            <NuxtLink :to="`/books/${entry.bookId}/`">{{ entry.bookTitle }}</NuxtLink>
            <span>·</span>
            <span>{{ entry.author }}</span>
            <span v-if="entry.category">·</span>
            <span v-if="entry.category">{{ entry.category }}</span>
            <span v-if="entry.part">· {{ entry.part }}</span>
          </p>
          <p class="search-result-snippet" v-html="highlight(snippetFor(entry))" />
        </article>
      </section>

      <p v-else class="empty-state search-empty">
        没有找到匹配「{{ query }}」的章节，试试更换关键词或放宽筛选条件。
      </p>

      <div v-if="results.length > visibleResults.length" class="search-more">
        <button type="button" class="btn" @click="visibleLimit += 30">加载更多结果</button>
      </div>
    </template>
  </div>
</template>
