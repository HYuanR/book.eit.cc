<script setup lang="ts">
import type { SearchEntry, SearchMode } from '~/utils/searchEngine'
import { loadSearchShards, SearchEngine } from '~/utils/searchEngine'

interface SearchMeta {
  total: number
  categories: string[]
  authors: string[]
  tags: string[]
  years: string[]
}

const route = useRoute()
const router = useRouter()
const config = useResources()

const searchModes: Array<{ value: SearchMode; label: string; hint: string }> = [
  { value: 'fuzzy', label: '模糊搜索', hint: '按书名、章节标题进行模糊匹配' },
  { value: 'exact', label: '精确搜索', hint: '匹配章节标题、简介与精选内容' },
  { value: 'deep', label: '深度搜索', hint: '扫描标题、简介、精选内容与全文（预留评论检索）' },
]

const { data: searchMeta } = await useFetch<SearchMeta>('/api/search-meta.json')
const meta = computed<SearchMeta>(() => searchMeta.value ?? {
  total: 0,
  categories: [],
  authors: [],
  tags: [],
  years: [],
})

const initialParams = import.meta.client ? new URLSearchParams(window.location.search) : null
const readInitial = (key: string, fallback = '') => (
  initialParams?.get(key)
  ?? String((route.query as Record<string, unknown>)[key] ?? fallback)
)
const initialMode = readInitial('mode', 'fuzzy')
const query = ref(readInitial('q'))
const mode = ref<SearchMode>(
  initialMode === 'exact' || initialMode === 'deep' ? initialMode : 'fuzzy',
)
const filters = reactive({
  category: readInitial('category'),
  author: readInitial('author'),
  tag: readInitial('tag'),
  year: readInitial('year'),
  minRating: Number(readInitial('minRating', '0') || 0),
  language: readInitial('language'),
})

const { begin: beginLoading, end: endLoading } = useTopLoading()
const results = ref<SearchEntry[]>([])
const searchLoading = ref(false)
const searchError = ref(false)
const partialIndexError = ref(false)
const shardProgress = reactive({ done: 0, total: 0, matched: 0, failed: 0 })
const workerCount = ref(0)
let searchEngine: SearchEngine | null = null
let searchSeq = 0
let debounceTimer: ReturnType<typeof setTimeout> | null = null
const visibleLimit = ref(30)

function ensureEngine() {
  if (!searchEngine) searchEngine = new SearchEngine()
  return searchEngine
}

async function runSearch() {
  const seq = ++searchSeq
  const keyword = query.value.trim()
  if (!keyword) {
    searchEngine?.cancel()
    results.value = []
    searchLoading.value = false
    searchError.value = false
    partialIndexError.value = false
    shardProgress.done = 0
    shardProgress.total = 0
    shardProgress.matched = 0
    shardProgress.failed = 0
    workerCount.value = 0
    visibleLimit.value = 30
    endLoading('search')
    return
  }

  searchLoading.value = true
  searchError.value = false
  partialIndexError.value = false
  results.value = []
  shardProgress.done = 0
  shardProgress.total = 0
  shardProgress.matched = 0
  shardProgress.failed = 0
  visibleLimit.value = 30
  beginLoading('search')

  const activeMode = mode.value
  const activeFilters = { ...filters }
  try {
    const shards = await loadSearchShards(activeMode)
    if (seq !== searchSeq) return
    shardProgress.total = shards.length
    const tokens = keyword.toLowerCase().split(/\s+/).filter(Boolean)
    const engine = ensureEngine()
    engine.search(
      shards,
      { mode: activeMode, tokens, filters: activeFilters, cache: activeMode !== 'deep' },
      {
        onProgress: (info) => {
          if (seq !== searchSeq) return
          shardProgress.done = info.done
          shardProgress.total = info.total
          shardProgress.matched = info.matched
          shardProgress.failed = info.failed
        },
        onResults: (incoming) => {
          if (seq !== searchSeq) return
          if (incoming.length) results.value = results.value.concat(incoming)
        },
        onDone: (info) => {
          if (seq !== searchSeq) return
          shardProgress.done = info.done
          shardProgress.total = info.total
          shardProgress.matched = info.matched
          shardProgress.failed = info.failed
          searchLoading.value = false
          partialIndexError.value = info.failed > 0
          searchError.value = info.matched === 0 && info.total > 0 && info.failed >= info.total
          endLoading('search')
        },
      },
    )
    workerCount.value = engine.lastWorkerCount
  } catch (error) {
    if (seq !== searchSeq) return
    console.error('[Search] 搜索索引加载失败', error)
    searchLoading.value = false
    searchError.value = true
    partialIndexError.value = false
    endLoading('search')
  }
}

function scheduleSearch() {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    debounceTimer = null
    runSearch()
  }, 180)
}

let urlSyncTimer: ReturnType<typeof setTimeout> | null = null

function syncUrlQuery() {
  const keyword = query.value.trim()
  if (!keyword && import.meta.client) {
    // 初始水合阶段 URL 里已有 q 时，等待恢复逻辑读取，不能先把它清掉
    if (new URLSearchParams(window.location.search).get('q')) return
  }
  const next: Record<string, string> = {}
  if (keyword) next.q = keyword
  if (mode.value !== 'fuzzy') next.mode = mode.value
  if (filters.category) next.category = filters.category
  if (filters.author) next.author = filters.author
  if (filters.tag) next.tag = filters.tag
  if (filters.year) next.year = filters.year
  if (filters.minRating) next.minRating = String(filters.minRating)
  if (filters.language) next.language = filters.language
  const currentKeys = Object.keys(route.query)
  const same = Object.keys(next).length === currentKeys.length
    && Object.entries(next).every(([key, value]) => String(route.query[key] ?? '') === value)
  if (same) return
  router.replace({ path: route.path, query: next, hash: route.hash })
}

function scheduleUrlSync() {
  if (urlSyncTimer) clearTimeout(urlSyncTimer)
  urlSyncTimer = setTimeout(() => {
    urlSyncTimer = null
    syncUrlQuery()
  }, 260)
}

function retrySearch() {
  runSearch()
}

watch(
  [query, mode, () => ({ ...filters })],
  () => {
    if (!import.meta.client) return
    scheduleSearch()
    scheduleUrlSync()
  },
  { deep: true, immediate: true },
)

function restoreQueryFromRoute() {
  if (query.value.trim()) return
  const params = route.query
  const keyword = typeof params.q === 'string' ? params.q : ''
  if (!keyword) return
  query.value = keyword
  const urlMode = typeof params.mode === 'string' ? params.mode : ''
  if (urlMode === 'exact' || urlMode === 'deep' || urlMode === 'fuzzy') mode.value = urlMode
  filters.category = typeof params.category === 'string' ? params.category : filters.category
  filters.author = typeof params.author === 'string' ? params.author : filters.author
  filters.tag = typeof params.tag === 'string' ? params.tag : filters.tag
  filters.year = typeof params.year === 'string' ? params.year : filters.year
  filters.minRating = Number(params.minRating ?? filters.minRating) || 0
  filters.language = typeof params.language === 'string' ? params.language : filters.language
}

if (import.meta.client) {
  router.isReady().then(() => {
    restoreQueryFromRoute()
  })
}

onBeforeUnmount(() => {
  if (debounceTimer) clearTimeout(debounceTimer)
  if (urlSyncTimer) clearTimeout(urlSyncTimer)
  searchEngine?.cancel()
  endLoading('search')
})

const categories = computed(() =>
  [...new Set(meta.value.categories.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN')),
)
function splitAuthors(author: string) {
  const result: string[] = []
  let current = ''
  let depth = 0
  for (const ch of author) {
    if (ch === '（' || ch === '(') depth += 1
    if ((ch === '）' || ch === ')') && depth > 0) depth -= 1
    if (depth === 0 && /[、,，]/.test(ch)) {
      if (current.trim()) result.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim()) result.push(current.trim())
  return result
}

const authors = computed(() =>
  [...new Set(meta.value.authors.flatMap((author) => splitAuthors(author)))]
    .sort((a, b) => a.localeCompare(b, 'zh-CN')),
)
const tags = computed(() =>
  [...new Set(meta.value.tags)].sort((a, b) => a.localeCompare(b, 'zh-CN')),
)
const years = computed(() =>
  [...new Set(meta.value.years.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN')),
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
  if (entry.hitSnippet) return entry.hitSnippet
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
  return entry.description || (entry.content ?? '').slice(0, 120)
}

function chapterLink(entry: SearchEntry) {
  const base = `/books/${entry.bookId}/${entry.slug}/`
  const keyword = query.value.trim()
  return keyword ? `${base}?q=${encodeURIComponent(keyword)}` : base
}

function openResult(entry: SearchEntry, event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) {
    return
  }
  const target = event.target as Element | null
  if (target?.closest('a, button, input, select, textarea')) return
  const selection = window.getSelection?.()
  if (selection && selection.toString().trim()) return
  // 在新标签页打开章节，当前搜索页保持查询条件、结果和滚动位置不变
  window.open(chapterLink(entry), '_blank', 'noopener,noreferrer')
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

    <section v-else-if="searchError" class="search-empty">
      <p class="empty-state">搜索索引加载失败。</p>
      <button type="button" class="btn" @click="retrySearch">重试</button>
    </section>

    <template v-else>
      <div class="search-meta">
        <span v-if="searchLoading">
          正在多线程检索：已命中 <strong>{{ results.length }}</strong> 条<template v-if="shardProgress.total">（{{ shardProgress.done }}/{{ shardProgress.total }} 分片<template v-if="workerCount"> · {{ workerCount }} 线程</template>）</template>
        </span>
        <span v-else>共找到 <strong>{{ results.length }}</strong> 条章节结果<template v-if="workerCount"> · {{ workerCount }} 线程并行</template></span>
        <span v-if="results.length > visibleResults.length">当前显示前 {{ visibleResults.length }} 条</span>
      </div>

      <p v-if="partialIndexError && !searchLoading" class="search-partial-warning">
        部分索引分片加载失败，结果可能不完整。
      </p>

      <section v-if="visibleResults.length" class="search-results" aria-label="搜索结果">
        <article
          v-for="entry in visibleResults"
          :key="`${entry.bookId}-${entry.slug}`"
          class="search-result"
          @click="openResult(entry, $event)"
        >
          <h2 class="search-result-title">
            <a
              :href="chapterLink(entry)"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span v-if="entry.label && entry.title !== '正文'" class="chapter-list-label">{{ entry.label }}</span>
              <span v-html="highlight(entry.title === '正文' ? entry.bookTitle : entry.title)" />
            </a>
          </h2>
          <p class="search-result-meta">
            <a :href="`/books/${entry.bookId}/`" target="_blank" rel="noopener noreferrer">{{ entry.bookTitle }}</a>
            <span>·</span>
            <span>{{ entry.author }}</span>
            <span v-if="entry.category">·</span>
            <span v-if="entry.category">{{ entry.category }}</span>
            <span v-if="entry.part">· {{ entry.part }}</span>
          </p>
          <p class="search-result-snippet" v-html="highlight(snippetFor(entry))" />
        </article>
      </section>

      <section v-else-if="searchLoading" class="search-loading" aria-live="polite">
        <span>正在并行请求索引分片并匹配结果…</span>
      </section>

      <p v-else class="empty-state search-empty">
        没有找到匹配「{{ query }}」的章节，试试更换关键词或放宽筛选条件。
      </p>

      <div v-if="results.length > visibleResults.length" class="search-more">
        <button type="button" class="btn" @click="visibleLimit += 30">加载更多结果</button>
      </div>

      <div v-if="searchLoading && results.length" class="search-loading search-loading-inline" aria-live="polite">
        <span>仍在并行检索其余索引分片，结果会继续追加…</span>
      </div>
    </template>
  </div>
</template>
