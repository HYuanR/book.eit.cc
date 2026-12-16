import { RESOURCE_SITES } from '~/composables/useResources'

export interface SearchEntry {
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
  content?: string
  comments?: string[]
  hitSnippet?: string
}

export type SearchMode = 'fuzzy' | 'exact' | 'deep'

export interface SearchFilters {
  category: string
  author: string
  tag: string
  year: string
  minRating: number
  language: string
}

export interface SearchShard {
  id: string
  url: string
  count?: number
  bytes?: number
}

export interface SearchProgressInfo {
  done: number
  total: number
  matched: number
  failed: number
}

export interface SearchRunParams {
  mode: SearchMode
  tokens: string[]
  filters: SearchFilters
  cache: boolean
}

export interface SearchCallbacks {
  onResults?: (results: SearchEntry[], info: SearchProgressInfo & { shardId: string }) => void
  onProgress?: (info: SearchProgressInfo) => void
  onDone?: (info: SearchProgressInfo & { canceled: boolean }) => void
}

interface SearchManifestShard {
  id?: string
  url: string
  count?: number
  bytes?: number
}

interface SearchManifestGroup {
  count?: number
  bytes?: number
  shards?: SearchManifestShard[]
}

interface SearchManifest {
  schemaVersion?: number
  lite?: SearchManifestGroup
  full?: SearchManifestGroup
}

interface SearchState {
  queryId: number
  total: number
  done: number
  matched: number
  failed: number
  canceled: boolean
  finished: boolean
  callbacks: SearchCallbacks
}

const WORKER_SOURCE = String.raw`
const shardCache = new Map();
let latestQueryId = 0;
let currentController = null;

function fuzzyTitle(title, keyword) {
  const text = String(title || '').toLowerCase().replace(/\s+/g, '');
  const key = String(keyword || '').toLowerCase().replace(/\s+/g, '');
  if (!key) return false;
  if (text.includes(key)) return true;
  let i = 0;
  for (const ch of text) {
    if (ch === key[i]) i += 1;
    if (i === key.length) return true;
  }
  return false;
}

function matchesFilters(entry, filters) {
  if (filters.category && entry.category !== filters.category) return false;
  if (filters.author && !String(entry.author || '').includes(filters.author)) return false;
  if (filters.tag && !(entry.tags || []).includes(filters.tag)) return false;
  if (filters.year && entry.year !== filters.year) return false;
  if (filters.minRating && (entry.rating || 0) < filters.minRating) return false;
  if (filters.language && entry.language !== filters.language) return false;
  return true;
}

function matchesQuery(entry, mode, tokens) {
  if (!tokens || !tokens.length) return false;
  if (mode === 'fuzzy') {
    return tokens.every((token) => fuzzyTitle(entry.title, token));
  }
  if (mode === 'exact') {
    const haystack = [entry.title, entry.description, ...(entry.highlights || [])].join(' ').toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  }
  const haystack = [
    entry.title,
    entry.description,
    ...(entry.highlights || []),
    entry.content || '',
    ...(entry.comments || []),
  ].join(' ').toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

function makeSnippet(entry, mode, tokens) {
  if (mode === 'deep' && entry.content) {
    const lower = entry.content.toLowerCase();
    let hit = -1;
    for (const token of tokens) {
      const pos = lower.indexOf(token);
      if (pos >= 0 && (hit < 0 || pos < hit)) hit = pos;
    }
    if (hit >= 0) {
      const start = Math.max(0, hit - 36);
      const end = Math.min(entry.content.length, hit + 90);
      return (start > 0 ? '…' : '') + entry.content.slice(start, end) + (end < entry.content.length ? '…' : '');
    }
  }
  if (mode === 'exact') {
    const featured = [entry.description, ...(entry.highlights || [])]
      .find((text) => tokens.some((token) => String(text || '').toLowerCase().includes(token)));
    if (featured) return featured;
  }
  return entry.description || String(entry.content || '').slice(0, 120);
}

function compactEntry(entry, mode, tokens) {
  return {
    bookId: entry.bookId,
    bookTitle: entry.bookTitle,
    author: entry.author,
    category: entry.category,
    tags: entry.tags || [],
    year: entry.year,
    rating: entry.rating,
    language: entry.language,
    slug: entry.slug,
    title: entry.title,
    label: entry.label || '',
    part: entry.part || '',
    description: entry.description || '',
    highlights: entry.highlights || [],
    hitSnippet: makeSnippet(entry, mode, tokens),
  };
}

self.onmessage = function (event) {
  const msg = event.data || {};
  if (msg.type === 'cancel') {
    latestQueryId = Math.max(latestQueryId, msg.queryId || 0);
    if (currentController) {
      try { currentController.abort(); } catch (e) {}
      currentController = null;
    }
    return;
  }
  if (msg.type !== 'search') return;
  if (msg.queryId !== latestQueryId) {
    latestQueryId = msg.queryId;
    if (currentController) {
      try { currentController.abort(); } catch (e) {}
    }
    currentController = typeof AbortController !== 'undefined' ? new AbortController() : null;
  } else if (!currentController && typeof AbortController !== 'undefined') {
    currentController = new AbortController();
  }
  const controller = currentController;
  const queryId = msg.queryId;
  const shard = msg.shard;
  const mode = msg.mode;
  const tokens = msg.tokens || [];
  const filters = msg.filters || {};
  const useCache = Boolean(msg.cache);

  (async function () {
    try {
      let entries = useCache ? shardCache.get(shard.url) : null;
      if (!entries) {
        const res = await fetch(shard.url, controller ? { signal: controller.signal } : undefined);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        entries = await res.json();
        if (useCache) shardCache.set(shard.url, entries);
      }
      if (queryId !== latestQueryId) return;
      const results = [];
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (matchesFilters(entry, filters) && matchesQuery(entry, mode, tokens)) {
          results.push(compactEntry(entry, mode, tokens));
        }
      }
      self.postMessage({ type: 'result', queryId: queryId, shardId: shard.id, results: results });
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (queryId !== latestQueryId) return;
      self.postMessage({
        type: 'error',
        queryId: queryId,
        shardId: shard.id,
        error: String((err && err.message) || err),
      });
    }
  })();
};
`

const manifestCache = new Map<string, Promise<SearchShard[]>>()

async function fetchSiteShards(mode: SearchMode): Promise<SearchShard[]> {
  const sites = RESOURCE_SITES.filter((site) => site.enabled !== false)
  if (!sites.length) throw new Error('No resource site configured')
  const modeKey = mode === 'deep' ? 'full' : 'lite'
  const settled = await Promise.allSettled(sites.map(async (site) => {
    const cacheKey = `${site.id}:${mode}`
    const cached = manifestCache.get(cacheKey)
    if (cached) return cached
    const promise = (async () => {
      const manifestUrl = site.searchManifestUrl
        || new URL('/api/search-manifest.json', site.baseUrl).href
      try {
        const res = await fetch(manifestUrl)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const manifest = (await res.json()) as SearchManifest
        const group = manifest[modeKey]
        if (!group || !Array.isArray(group.shards) || !group.shards.length) {
          throw new Error('Invalid search manifest')
        }
        return group.shards.map((shard, index) => ({
          id: `${site.id}-${shard.id || `${modeKey}-${String(index).padStart(3, '0')}`}`,
          url: new URL(shard.url, manifestUrl).href,
          count: shard.count,
          bytes: shard.bytes,
        }))
      } catch (error) {
        // 兼容旧资源站：没有分片清单时退回完整索引单文件
        const fallbackUrl = mode === 'deep' ? site.searchIndexUrl : site.searchLiteUrl
        if (!fallbackUrl) throw error
        return [{ id: `${site.id}-legacy-${mode}`, url: fallbackUrl }]
      }
    })()
    manifestCache.set(cacheKey, promise)
    promise.catch(() => manifestCache.delete(cacheKey))
    return promise
  }))
  const shards: SearchShard[] = []
  let firstError: unknown = null
  for (const result of settled) {
    if (result.status === 'fulfilled') shards.push(...result.value)
    else if (!firstError) firstError = result.reason
  }
  if (!shards.length) throw firstError || new Error('No search index available')
  return shards
}

export function loadSearchShards(mode: SearchMode) {
  return fetchSiteShards(mode)
}

export class SearchEngine {
  /** 当前/最近一次检索实际启动的线程数（每个分片一个独立 Worker，不设上限） */
  lastWorkerCount = 0
  private workerUrl: string | null = null
  private sequence = 0
  private current: SearchState | null = null
  // 轻量索引分片 Worker 常驻以缓存已解析分片；每个分片对应一个独立线程
  private cachedWorkers = new Map<string, Worker>()
  // 全文分片用一次性 Worker，结果返回或取消后立即终止释放内存
  private ephemeralWorkers = new Set<Worker>()

  constructor() {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      this.workerUrl = null
      return
    }
    const blob = new Blob([WORKER_SOURCE], { type: 'application/javascript' })
    this.workerUrl = URL.createObjectURL(blob)
  }

  private createWorker() {
    if (!this.workerUrl) throw new Error('当前环境不支持 Web Worker')
    return new Worker(this.workerUrl)
  }

  private finishIfDone() {
    const state = this.current
    if (!state || state.finished || state.canceled) return
    if (state.done < state.total) return
    state.finished = true
    state.callbacks.onProgress?.({ done: state.done, total: state.total, matched: state.matched, failed: state.failed })
    state.callbacks.onDone?.({ done: state.done, total: state.total, matched: state.matched, failed: state.failed, canceled: false })
  }

  private handleMessage(message: { type?: string; queryId?: number; shardId?: string; results?: SearchEntry[]; error?: string }) {
    const state = this.current
    if (!state || !message) return
    if (message.queryId !== state.queryId || state.finished || state.canceled) return
    state.done += 1
    if (message.type === 'result') {
      const incoming = Array.isArray(message.results) ? message.results : []
      state.matched += incoming.length
      const info = { done: state.done, total: state.total, matched: state.matched, failed: state.failed }
      state.callbacks.onProgress?.(info)
      if (incoming.length) {
        state.callbacks.onResults?.(incoming, { ...info, shardId: message.shardId || '' })
      }
    } else if (message.type === 'error') {
      state.failed += 1
      state.callbacks.onProgress?.({ done: state.done, total: state.total, matched: state.matched, failed: state.failed })
    }
    this.finishIfDone()
  }

  private handleWorkerError(worker: Worker, queryId?: number) {
    for (const [key, value] of this.cachedWorkers) {
      if (value === worker) this.cachedWorkers.delete(key)
    }
    if (this.ephemeralWorkers.has(worker)) {
      this.ephemeralWorkers.delete(worker)
      try { worker.terminate() } catch {
        // 忽略
      }
    }
    const state = this.current
    if (!state || state.finished || state.canceled) return
    if (queryId !== undefined && queryId !== state.queryId) return
    state.done += 1
    state.failed += 1
    state.callbacks.onProgress?.({ done: state.done, total: state.total, matched: state.matched, failed: state.failed })
    this.finishIfDone()
  }

  cancel() {
    if (this.current) {
      this.current.canceled = true
      this.current = null
    }
    for (const worker of this.ephemeralWorkers) {
      try { worker.terminate() } catch {
        // 忽略
      }
    }
    this.ephemeralWorkers.clear()
    for (const worker of this.cachedWorkers.values()) {
      try { worker.postMessage({ type: 'cancel', queryId: this.sequence }) } catch {
        // 忽略
      }
    }
  }

  search(shards: SearchShard[], params: SearchRunParams, callbacks: SearchCallbacks) {
    this.cancel()
    const queryId = ++this.sequence
    const state: SearchState = {
      queryId,
      total: shards.length,
      done: 0,
      matched: 0,
      failed: 0,
      canceled: false,
      finished: false,
      callbacks,
    }
    this.current = state
    this.lastWorkerCount = shards.length
    if (!shards.length) {
      state.finished = true
      callbacks.onProgress?.({ done: 0, total: 0, matched: 0, failed: 0 })
      callbacks.onDone?.({ done: 0, total: 0, matched: 0, failed: 0, canceled: false })
      return
    }
    if (!this.workerUrl) {
      state.canceled = true
      this.current = null
      throw new Error('当前环境不支持 Web Worker')
    }
    // 每个索引分片启动一个独立 Worker 线程，不限制线程数量
    shards.forEach((shard) => {
      const payload = {
        type: 'search',
        queryId,
        shard,
        mode: params.mode,
        tokens: params.tokens,
        filters: params.filters,
        cache: params.cache,
      }
      if (params.cache) {
        let worker = this.cachedWorkers.get(shard.id)
        if (!worker) {
          try {
            worker = this.createWorker()
          } catch {
            state.done += 1
            state.failed += 1
            return
          }
          this.cachedWorkers.set(shard.id, worker)
          worker.onmessage = (event) => this.handleMessage(event.data)
          worker.onerror = () => this.handleWorkerError(worker!)
        }
        try {
          worker.postMessage(payload)
        } catch {
          this.handleWorkerError(worker, queryId)
        }
      } else {
        let worker: Worker
        try {
          worker = this.createWorker()
        } catch {
          state.done += 1
          state.failed += 1
          return
        }
        this.ephemeralWorkers.add(worker)
        worker.onmessage = (event) => {
          try {
            this.handleMessage(event.data)
          } finally {
            try { worker.terminate() } catch {
              // 忽略
            }
            this.ephemeralWorkers.delete(worker)
          }
        }
        worker.onerror = () => {
          this.handleWorkerError(worker, queryId)
        }
        try {
          worker.postMessage(payload)
        } catch {
          this.handleWorkerError(worker, queryId)
        }
      }
    })
    callbacks.onProgress?.({ done: state.done, total: shards.length, matched: 0, failed: state.failed })
    this.finishIfDone()
  }
}
