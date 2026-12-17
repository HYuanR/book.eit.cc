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
  version?: string
  generatedAt?: string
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

function hasAsciiLetter(token) {
  return /[a-z]/i.test(token);
}

function matchesQuery(entry, mode, tokens) {
  if (!tokens || !tokens.length) return false;
  if (mode === 'fuzzy') {
    return tokens.every((token) => fuzzyTitle(entry.title, token) || fuzzyTitle(entry.bookTitle || '', token));
  }
  if (mode === 'exact') {
    const metaParts = [entry.bookTitle || '', entry.title, entry.description].concat(entry.highlights || []);
    if (tokens.some(hasAsciiLetter)) {
      const haystack = metaParts.join(' ').toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    }
    for (let t = 0; t < tokens.length; t++) {
      const token = tokens[t];
      let found = false;
      for (let i = 0; i < metaParts.length; i++) {
        if (String(metaParts[i] || '').includes(token)) { found = true; break; }
      }
      if (!found) return false;
    }
    return true;
  }
  // 深度搜索：逐字段匹配，不再 join 整章内容后再 lowercase 复制整段正文
  const metaParts = [entry.bookTitle || '', entry.title, entry.description]
    .concat(entry.highlights || [], entry.comments || []);
  const content = entry.content || '';
  let metaLower = null;
  let contentLower = null;
  for (let t = 0; t < tokens.length; t++) {
    const token = tokens[t];
    const ascii = hasAsciiLetter(token);
    let found = false;
    if (ascii) {
      if (metaLower === null) metaLower = metaParts.join(' ').toLowerCase();
      found = metaLower.includes(token);
    } else {
      for (let i = 0; i < metaParts.length; i++) {
        if (String(metaParts[i] || '').includes(token)) { found = true; break; }
      }
    }
    if (!found && content) {
      if (ascii) {
        if (contentLower === null) contentLower = content.toLowerCase();
        found = contentLower.includes(token);
      } else {
        found = content.includes(token);
      }
    }
    if (!found) return false;
  }
  return true;
}

function findHitIndex(content, tokens) {
  let lower = null;
  let hit = -1;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    let pos;
    if (hasAsciiLetter(token)) {
      if (lower === null) lower = content.toLowerCase();
      pos = lower.indexOf(token);
    } else {
      pos = content.indexOf(token);
    }
    if (pos >= 0 && (hit < 0 || pos < hit)) hit = pos;
  }
  return hit;
}

function makeSnippet(entry, mode, tokens) {
  if (mode === 'deep' && entry.content) {
    const hit = findHitIndex(entry.content, tokens);
    if (hit >= 0) {
      const start = Math.max(0, hit - 36);
      const end = Math.min(entry.content.length, hit + 90);
      return (start > 0 ? '…' : '') + entry.content.slice(start, end) + (end < entry.content.length ? '…' : '');
    }
  }
  if (mode === 'exact') {
    const fields = [entry.description].concat(entry.highlights || []);
    for (let i = 0; i < fields.length; i++) {
      const text = String(fields[i] || '');
      const lowerText = tokens.some(hasAsciiLetter) ? text.toLowerCase() : text;
      for (let t = 0; t < tokens.length; t++) {
        if (lowerText.includes(tokens[t])) return text;
      }
    }
  }
  return entry.description || String(entry.content || '').slice(0, 120);
}

async function loadShardEntries(url, controller) {
  let cache = null;
  try {
    if (typeof caches !== 'undefined') cache = await caches.open('book-search-shards-v1');
  } catch (e) {
    cache = null;
  }
  let response = null;
  if (cache) {
    try { response = await cache.match(url); } catch (e) { response = null; }
  }
  if (!response) {
    response = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!response.ok) throw new Error('HTTP ' + response.status);
    if (cache) {
      try { await cache.put(url, response.clone()); } catch (e) {}
    }
  }
  return await response.json();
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
        entries = await loadShardEntries(shard.url, controller);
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
        const version = manifest.version || manifest.generatedAt || ''
        return group.shards.map((shard, index) => {
          const url = new URL(shard.url, manifestUrl)
          // 版本化分片 URL 让浏览器 Cache Storage 可以长期复用未压缩的完整分片
          if (version) url.searchParams.set('v', version)
          return {
            id: `${site.id}-${shard.id || `${modeKey}-${String(index).padStart(3, '0')}`}`,
            url: url.href,
            count: shard.count,
            bytes: shard.bytes,
          }
        })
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
  /** 当前/最近一次检索使用的并发线程数（按分片队列调度，设有并发上限） */
  lastWorkerCount = 0
  private workerUrl: string | null = null
  private sequence = 0
  private current: SearchState | null = null
  // 轻量索引分片使用的常驻 Worker 池（线程内缓存已解析分片，跨检索复用）
  private cachedPool: Worker[] = []
  private cachedIdle: Worker[] = []
  private wakeDispatch: (() => void) | null = null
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
    const cachedIndex = this.cachedPool.indexOf(worker)
    if (cachedIndex >= 0) this.cachedPool.splice(cachedIndex, 1)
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
    // 轻量常驻 Worker 正在处理的分片会在完成后自动回到空闲池并唤醒下一次检索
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
    const MAX_CONCURRENT_WORKERS = 12
    this.lastWorkerCount = Math.min(shards.length, MAX_CONCURRENT_WORKERS)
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
    // 按分片队列调度 Worker，并发上限 12：分片数量很大时不会一次性创建上千个线程
    const queue = shards.slice()
    let active = 0
    const dispatch = () => {
      if (state.canceled || state.finished) return
      while (active < MAX_CONCURRENT_WORKERS && queue.length) {
        const shard = queue.shift()!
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
          let worker: Worker | null = null
          while (this.cachedIdle.length) {
            const candidate = this.cachedIdle.pop()!
            if (this.cachedPool.includes(candidate)) {
              worker = candidate
              break
            }
          }
          if (!worker) {
            if (this.cachedPool.length >= MAX_CONCURRENT_WORKERS) {
              queue.unshift(shard)
              return
            }
            try {
              worker = this.createWorker()
              this.cachedPool.push(worker)
            } catch {
              state.done += 1
              state.failed += 1
              callbacks.onProgress?.({ done: state.done, total: shards.length, matched: state.matched, failed: state.failed })
              this.finishIfDone()
              continue
            }
          }
          const currentWorker = worker
          active += 1
          let released = false
          const release = () => {
            if (released) return
            released = true
            active -= 1
            dispatch()
          }
          currentWorker.onmessage = (event) => {
            this.handleMessage(event.data)
            if (!this.cachedIdle.includes(currentWorker) && this.cachedPool.includes(currentWorker)) {
              this.cachedIdle.push(currentWorker)
            }
            if (event.data && event.data.queryId === queryId) {
              release()
            } else {
              const wake = this.wakeDispatch
              if (wake) wake()
            }
          }
          currentWorker.onerror = () => {
            this.handleWorkerError(currentWorker, queryId)
            release()
          }
          try {
            currentWorker.postMessage(payload)
          } catch {
            this.handleWorkerError(currentWorker, queryId)
            release()
          }
        } else {
          let worker: Worker
          try {
            worker = this.createWorker()
            this.ephemeralWorkers.add(worker)
          } catch {
            state.done += 1
            state.failed += 1
            callbacks.onProgress?.({ done: state.done, total: shards.length, matched: state.matched, failed: state.failed })
            this.finishIfDone()
            continue
          }
          active += 1
          let released = false
          const release = () => {
            if (released) return
            released = true
            active -= 1
            dispatch()
          }
          worker.onmessage = (event) => {
            try {
              this.handleMessage(event.data)
            } finally {
              try { worker.terminate() } catch {
                // 忽略
              }
              this.ephemeralWorkers.delete(worker)
              release()
            }
          }
          worker.onerror = () => {
            this.handleWorkerError(worker, queryId)
            try { worker.terminate() } catch {
              // 忽略
            }
            this.ephemeralWorkers.delete(worker)
            release()
          }
          try {
            worker.postMessage(payload)
          } catch {
            this.handleWorkerError(worker, queryId)
            try { worker.terminate() } catch {
              // 忽略
            }
            this.ephemeralWorkers.delete(worker)
            release()
          }
        }
      }
    }
    this.wakeDispatch = dispatch
    dispatch()
    callbacks.onProgress?.({ done: state.done, total: shards.length, matched: 0, failed: state.failed })
    this.finishIfDone()
  }
}
