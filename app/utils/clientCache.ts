/**
 * 本地缓存与云端同步预留层。
 *
 * - zreader 的阅读器数据继续保存在原有的 localStorage 键（book:v1:*）中，完全兼容旧数据。
 * - 所有阅读器写入都会经过这里创建的 StorageAdapter，并被转换为结构化操作记录到 outbox。
 * - 站点偏好（主题、语言）也通过同一套操作日志记录。
 * - 未来接入后端时，只需要在 config/resources.json 配置 sync.endpoint 并把 enabled 设为 true，
 *   syncClientCache() 会按 push/pull 协议上传本地操作并应用远端操作。
 */

export type SyncEntity =
  | 'highlight'
  | 'bookmark'
  | 'progress'
  | 'settings'
  | 'pad'
  | 'layout'
  | 'preference'
  | 'record'

export type SyncOperationType = 'upsert' | 'delete'

export interface SyncOperation {
  id: string
  at: string
  clientId: string
  seq: number
  entity: SyncEntity
  entityId: string
  storageKey: string
  bookId?: string
  chapterId?: string
  op: SyncOperationType
  data?: unknown
}

export interface ClientSyncMeta {
  version: number
  clientId: string
  seq: number
  cursor: string | null
  lastSyncAt: string | null
}

export interface SyncEndpointConfig {
  enabled: boolean
  endpoint: string
  autoSync?: boolean
  batchSize?: number
}

export interface ClientCacheSnapshot {
  app: 'book.eit.cc'
  schemaVersion: number
  exportedAt: string
  clientId: string
  preferences: {
    theme: string | null
    locale: string | null
  }
  readerRecords: Record<string, string>
  pendingOperations: SyncOperation[]
}

export interface CacheChangeEvent {
  type: 'operation' | 'remote' | 'preference'
  operation?: SyncOperation
  count?: number
}

export const CLIENT_CACHE_SCHEMA_VERSION = 1
export const READER_STORAGE_PREFIX = 'book'
export const READER_STORAGE_NAMESPACE = `${READER_STORAGE_PREFIX}:v1:`
export const SYNC_META_KEY = 'book:sync:v1:meta'
export const SYNC_OUTBOX_KEY = 'book:sync:v1:outbox'
const OUTBOX_LIMIT = 500
const STORAGE_EVENT = 'book:cache-change'

export const PREFERENCE_STORAGE_KEYS = {
  theme: 'book-theme',
  locale: 'book-locale',
} as const

export type PreferenceKey = keyof typeof PREFERENCE_STORAGE_KEYS

type Listener = (event: CacheChangeEvent) => void
const listeners = new Set<Listener>()

function isBrowser() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

function safeGetRaw(key: string): string | null {
  if (!isBrowser()) return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetRaw(key: string, value: string) {
  if (!isBrowser()) return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // 忽略无痕模式或存储配额异常，阅读器自身也会处理写入错误
  }
}

function safeRemoveRaw(key: string) {
  if (!isBrowser()) return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // 忽略本地存储异常
  }
}

function readJson<T>(key: string, fallback: T): T {
  const raw = safeGetRaw(key)
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  safeSetRaw(key, JSON.stringify(value))
}

function makeClientId() {
  if (isBrowser() && typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `client-${crypto.randomUUID()}`
  }
  return `client-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function subscribeClientCache(listener: Listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function emitClientCache(event: CacheChangeEvent) {
  listeners.forEach((listener) => {
    try {
      listener(event)
    } catch {
      // 单个监听器异常不影响缓存写入
    }
  })
  if (isBrowser()) {
    try {
      window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: event }))
    } catch {
      // 忽略自定义事件异常
    }
  }
}

export function getClientSyncMeta(): ClientSyncMeta {
  const stored = readJson<Partial<ClientSyncMeta> | null>(SYNC_META_KEY, null)
  const meta: ClientSyncMeta = {
    version: CLIENT_CACHE_SCHEMA_VERSION,
    clientId: typeof stored?.clientId === 'string' && stored.clientId ? stored.clientId : '',
    seq: typeof stored?.seq === 'number' && Number.isFinite(stored.seq) ? stored.seq : 0,
    cursor: typeof stored?.cursor === 'string' ? stored.cursor : null,
    lastSyncAt: typeof stored?.lastSyncAt === 'string' ? stored.lastSyncAt : null,
  }
  if (!meta.clientId) {
    meta.clientId = makeClientId()
    writeJson(SYNC_META_KEY, meta)
  }
  return meta
}

function saveClientSyncMeta(meta: ClientSyncMeta) {
  writeJson(SYNC_META_KEY, meta)
}

export function getPendingSyncOperations(): SyncOperation[] {
  const list = readJson<SyncOperation[]>(SYNC_OUTBOX_KEY, [])
  return Array.isArray(list) ? list.filter((item) => item && typeof item.id === 'string') : []
}

function enqueueOperation(input: Omit<SyncOperation, 'id' | 'at' | 'clientId' | 'seq'>): SyncOperation | null {
  if (!isBrowser()) return null
  const meta = getClientSyncMeta()
  meta.seq += 1
  const operation: SyncOperation = {
    ...input,
    id: `${meta.clientId}:${meta.seq}`,
    at: new Date().toISOString(),
    clientId: meta.clientId,
    seq: meta.seq,
  }
  const queue = getPendingSyncOperations()
  queue.push(operation)
  while (queue.length > OUTBOX_LIMIT) queue.shift()
  saveClientSyncMeta(meta)
  try {
    writeJson(SYNC_OUTBOX_KEY, queue)
  } catch {
    // 存储配额不足时尽量保留最近的少量操作
    writeJson(SYNC_OUTBOX_KEY, queue.slice(-50))
  }
  emitClientCache({ type: 'operation', operation })
  return operation
}

export function clearSyncedOperations(ids: Iterable<string>) {
  const acked = new Set(ids)
  if (!acked.size) return
  const remaining = getPendingSyncOperations().filter((op) => !acked.has(op.id))
  writeJson(SYNC_OUTBOX_KEY, remaining)
}

export function readClientPreference(key: PreferenceKey): string | null {
  return safeGetRaw(PREFERENCE_STORAGE_KEYS[key])
}

export function writeClientPreference(key: PreferenceKey, value: string) {
  const storageKey = PREFERENCE_STORAGE_KEYS[key]
  safeSetRaw(storageKey, value)
  enqueueOperation({
    entity: 'preference',
    entityId: key,
    storageKey,
    op: 'upsert',
    data: value,
  })
  emitClientCache({ type: 'preference' })
}

interface ReaderKeyInfo {
  kind: 'settings' | 'layout' | 'readerTheme' | 'highlights' | 'bookmarks' | 'progress' | 'pad' | 'record'
  bookId?: string
  chapterId?: string
  entityId?: string
}

function decodePart(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function parseReaderStorageKey(key: string): ReaderKeyInfo | null {
  if (!key.startsWith(READER_STORAGE_NAMESPACE)) return null
  const suffix = key.slice(READER_STORAGE_NAMESPACE.length)
  if (suffix === 'settings') return { kind: 'settings', entityId: 'settings' }
  if (suffix === 'layout') return { kind: 'layout', entityId: 'layout' }
  if (suffix === 'theme') return { kind: 'readerTheme', entityId: 'readerTheme' }
  if (suffix === 'pad:global') return { kind: 'pad', entityId: 'global' }
  if (suffix.startsWith('pad:book:')) {
    const bookId = decodePart(suffix.slice('pad:book:'.length))
    return { kind: 'pad', bookId, entityId: `book:${bookId}` }
  }
  if (suffix.startsWith('pad:chapter:')) {
    const rest = suffix.slice('pad:chapter:'.length)
    const idx = rest.indexOf(':')
    const bookId = decodePart(idx >= 0 ? rest.slice(0, idx) : rest)
    const chapterId = idx >= 0 ? decodePart(rest.slice(idx + 1)) : undefined
    return { kind: 'pad', bookId, chapterId, entityId: `chapter:${bookId}:${chapterId ?? ''}` }
  }
  const match = /^book:([^:]+):(highlights|bookmarks|progress)$/.exec(suffix)
  if (match) {
    return {
      kind: match[2] as 'highlights' | 'bookmarks' | 'progress',
      bookId: decodePart(match[1]),
    }
  }
  return { kind: 'record', entityId: suffix }
}

function parseEnvelope(raw: string | null): { v: number, data: unknown } | null {
  if (raw == null) return null
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && 'data' in parsed) {
      return { v: typeof parsed.v === 'number' ? parsed.v : 1, data: (parsed as { data: unknown }).data }
    }
  } catch {
    // 忽略损坏数据
  }
  return null
}

function encodeEnvelope(value: { v: number, data: unknown }) {
  return JSON.stringify(value)
}

function parseArrayData(raw: string | null): unknown[] {
  const env = parseEnvelope(raw)
  return env && Array.isArray(env.data) ? env.data : []
}

function itemId(item: unknown) {
  return item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string'
    ? (item as { id: string }).id
    : null
}

function recordCollectionDiff(
  key: string,
  kind: 'highlights' | 'bookmarks',
  bookId: string | undefined,
  oldRaw: string | null,
  newRaw: string | null,
) {
  const oldItems = parseArrayData(oldRaw)
  const newItems = parseArrayData(newRaw)
  const oldMap = new Map<string, unknown>()
  const newMap = new Map<string, unknown>()
  for (const item of oldItems) {
    const id = itemId(item)
    if (id) oldMap.set(id, item)
  }
  for (const item of newItems) {
    const id = itemId(item)
    if (id) newMap.set(id, item)
  }
  const entity: SyncEntity = kind === 'highlights' ? 'highlight' : 'bookmark'
  for (const [id, item] of newMap) {
    const prev = oldMap.get(id)
    if (!prev || JSON.stringify(prev) !== JSON.stringify(item)) {
      const chapterId = item && typeof item === 'object' && typeof (item as { chapterId?: unknown }).chapterId === 'string'
        ? (item as { chapterId: string }).chapterId
        : undefined
      enqueueOperation({
        entity,
        entityId: id,
        storageKey: key,
        bookId,
        chapterId,
        op: 'upsert',
        data: item,
      })
    }
  }
  for (const [id, item] of oldMap) {
    if (!newMap.has(id)) {
      const chapterId = item && typeof item === 'object' && typeof (item as { chapterId?: unknown }).chapterId === 'string'
        ? (item as { chapterId: string }).chapterId
        : undefined
      enqueueOperation({
        entity,
        entityId: id,
        storageKey: key,
        bookId,
        chapterId,
        op: 'delete',
        data: null,
      })
    }
  }
}

function recordStorageWrite(key: string, oldRaw: string | null, newRaw: string | null) {
  const info = parseReaderStorageKey(key)
  if (!info) return
  if (info.kind === 'highlights' || info.kind === 'bookmarks') {
    recordCollectionDiff(key, info.kind, info.bookId, oldRaw, newRaw)
    return
  }
  if (info.kind === 'record') {
    enqueueOperation({
      entity: 'record',
      entityId: info.entityId ?? key,
      storageKey: key,
      op: newRaw == null ? 'delete' : 'upsert',
      data: newRaw,
    })
    return
  }
  if (newRaw == null) {
    enqueueOperation({
      entity: info.kind === 'readerTheme' ? 'preference' : info.kind,
      entityId: info.entityId ?? info.bookId ?? key,
      storageKey: key,
      bookId: info.bookId,
      chapterId: info.chapterId,
      op: 'delete',
      data: null,
    })
    return
  }
  const env = parseEnvelope(newRaw)
  const data = info.kind === 'settings' || info.kind === 'layout' || info.kind === 'pad' || info.kind === 'progress'
    ? (env ? env.data : newRaw)
    : newRaw
  enqueueOperation({
    entity: info.kind === 'readerTheme' ? 'preference' : info.kind,
    entityId: info.entityId ?? info.bookId ?? info.kind,
    storageKey: key,
    bookId: info.bookId,
    chapterId: info.chapterId,
    op: 'upsert',
    data,
  })
}

export interface BookStorageAdapter {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
  keys(prefix?: string): string[]
  subscribe(listener: (key: string | null) => void): () => void
  /** 应用远端操作时静默写入，不产生新的 outbox 记录 */
  applyRemoteValue?(key: string, value: string | null): void
  notify?(key: string | null): void
}

let sharedAdapter: BookStorageAdapter | null = null

export function createReaderSyncAdapter(): BookStorageAdapter {
  const subscribers = new Set<(key: string | null) => void>()
  let listeningStorage = false

  function notify(key: string | null) {
    subscribers.forEach((listener) => {
      try {
        listener(key)
      } catch {
        // 忽略监听器异常
      }
    })
  }

  function ensureStorageListener() {
    if (listeningStorage || !isBrowser()) return
    listeningStorage = true
    window.addEventListener('storage', (event) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return
      if (event.key && event.key.startsWith(READER_STORAGE_NAMESPACE)) {
        notify(event.key)
      } else if (event.key === null) {
        notify(null)
      }
    })
  }

  return {
    get(key) {
      return safeGetRaw(key)
    },
    set(key, value) {
      const oldRaw = safeGetRaw(key)
      safeSetRaw(key, value)
      if (oldRaw !== value) recordStorageWrite(key, oldRaw, value)
    },
    remove(key) {
      const oldRaw = safeGetRaw(key)
      if (oldRaw == null) return
      safeRemoveRaw(key)
      recordStorageWrite(key, oldRaw, null)
    },
    keys(prefix = '') {
      if (!isBrowser()) return []
      const out: string[] = []
      try {
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const k = window.localStorage.key(i)
          if (k != null && k.startsWith(prefix)) out.push(k)
        }
      } catch {
        // 忽略存储访问异常
      }
      return out
    },
    subscribe(listener) {
      subscribers.add(listener)
      ensureStorageListener()
      return () => {
        subscribers.delete(listener)
      }
    },
    applyRemoteValue(key, value) {
      if (value == null) safeRemoveRaw(key)
      else safeSetRaw(key, value)
    },
    notify,
  }
}

export function getReaderSyncAdapter(): BookStorageAdapter {
  if (!sharedAdapter) sharedAdapter = createReaderSyncAdapter()
  return sharedAdapter
}

function mergeById(oldItems: unknown[], newItems: unknown[]) {
  const map = new Map<string, unknown>()
  for (const item of oldItems) {
    const id = itemId(item)
    if (id) map.set(id, item)
  }
  for (const item of newItems) {
    const id = itemId(item)
    if (!id) continue
    const current = map.get(id)
    if (!current) {
      map.set(id, item)
      continue
    }
    const currentUpdated = typeof (current as { updatedAt?: unknown }).updatedAt === 'string'
      ? (current as { updatedAt: string }).updatedAt
      : ''
    const incomingUpdated = typeof (item as { updatedAt?: unknown }).updatedAt === 'string'
      ? (item as { updatedAt: string }).updatedAt
      : ''
    if (incomingUpdated >= currentUpdated) map.set(id, item)
  }
  return [...map.values()]
}

function applyPreferenceOperation(operation: SyncOperation): boolean {
  if (operation.entity !== 'preference') return false
  const key = operation.storageKey === PREFERENCE_STORAGE_KEYS.theme
    ? PREFERENCE_STORAGE_KEYS.theme
    : operation.storageKey === PREFERENCE_STORAGE_KEYS.locale
      ? PREFERENCE_STORAGE_KEYS.locale
      : null
  if (!key) return false
  if (operation.op === 'delete') safeRemoveRaw(key)
  else if (typeof operation.data === 'string') safeSetRaw(key, operation.data)
  emitClientCache({ type: 'preference' })
  return true
}

function applyRemoteValue(key: string, value: string | null) {
  const adapter = sharedAdapter
  if (adapter?.applyRemoteValue) adapter.applyRemoteValue(key, value)
  else if (value == null) safeRemoveRaw(key)
  else safeSetRaw(key, value)
}

export function applyRemoteSyncOperations(operations: SyncOperation[]) {
  if (!Array.isArray(operations) || !operations.length) return { applied: 0, skipped: 0 }
  const meta = getClientSyncMeta()
  let applied = 0
  let skipped = 0
  const touched = new Set<string>()

  for (const operation of operations) {
    if (!operation || typeof operation !== 'object') {
      skipped += 1
      continue
    }
    if (operation.clientId && operation.clientId === meta.clientId) {
      skipped += 1
      continue
    }
    if (operation.entity === 'preference' && typeof operation.storageKey === 'string' && !operation.storageKey.startsWith(READER_STORAGE_NAMESPACE)) {
      if (applyPreferenceOperation(operation)) applied += 1
      else skipped += 1
      continue
    }
    const key = operation.storageKey
    if (typeof key !== 'string' || !key.startsWith(READER_STORAGE_NAMESPACE)) {
      skipped += 1
      continue
    }
    const info = parseReaderStorageKey(key)
    if (!info) {
      skipped += 1
      continue
    }

    if (info.kind === 'readerTheme') {
      if (operation.op === 'delete') applyRemoteValue(key, null)
      else if (typeof operation.data === 'string') applyRemoteValue(key, operation.data)
      else skipped += 1
      touched.add(key)
      applied += 1
      continue
    }

    if (info.kind === 'highlights' || info.kind === 'bookmarks') {
      const existingRaw = safeGetRaw(key)
      const existingEnv = parseEnvelope(existingRaw)
      const items = existingEnv && Array.isArray(existingEnv.data) ? existingEnv.data : []
      if (operation.op === 'delete') {
        const next = items.filter((item) => itemId(item) !== operation.entityId)
        const env = { v: existingEnv?.v ?? 1, data: next }
        applyRemoteValue(key, encodeEnvelope(env))
      } else {
        const incoming = operation.data
        if (!itemId(incoming)) {
          skipped += 1
          continue
        }
        const merged = mergeById(items, [incoming])
        const env = { v: existingEnv?.v ?? 1, data: merged }
        applyRemoteValue(key, encodeEnvelope(env))
      }
      touched.add(key)
      applied += 1
      continue
    }

    if (info.kind === 'record') {
      if (operation.op === 'delete') applyRemoteValue(key, null)
      else if (typeof operation.data === 'string') applyRemoteValue(key, operation.data)
      else applyRemoteValue(key, JSON.stringify(operation.data ?? null))
      touched.add(key)
      applied += 1
      continue
    }

    if (operation.op === 'delete') {
      applyRemoteValue(key, null)
      touched.add(key)
      applied += 1
      continue
    }

    const existingEnv = parseEnvelope(safeGetRaw(key))
    const nextEnv = { v: existingEnv?.v ?? 1, data: operation.data }
    applyRemoteValue(key, encodeEnvelope(nextEnv))
    touched.add(key)
    applied += 1
  }

  if (sharedAdapter?.notify && touched.size) {
    touched.forEach((key) => sharedAdapter?.notify?.(key))
  }
  if (applied) emitClientCache({ type: 'remote', count: applied })
  return { applied, skipped }
}

export async function syncClientCache(config: SyncEndpointConfig): Promise<{
  pushed: number
  pulled: number
  applied: number
  skipped: boolean
}> {
  if (!config?.enabled || !config.endpoint.trim()) {
    return { pushed: 0, pulled: 0, applied: 0, skipped: true }
  }
  const base = config.endpoint.replace(/\/+$/, '')
  const meta = getClientSyncMeta()
  const batchSize = Math.max(1, Math.min(200, config.batchSize ?? 100))
  const pending = getPendingSyncOperations()
  const batch = pending.slice(0, batchSize)
  let pushed = 0
  let pulled = 0
  let applied = 0

  if (batch.length) {
    const res = await fetch(`${base}/v1/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        protocolVersion: CLIENT_CACHE_SCHEMA_VERSION,
        clientId: meta.clientId,
        operations: batch,
      }),
    })
    if (!res.ok) throw new Error(`同步上传失败：${res.status}`)
    const result = await res.json().catch(() => ({})) as { acked?: string[], cursor?: string }
    const acked = Array.isArray(result.acked) && result.acked.length
      ? result.acked
      : batch.map((op) => op.id)
    clearSyncedOperations(acked)
    pushed = batch.length
    if (typeof result.cursor === 'string') meta.cursor = result.cursor
  }

  const pullUrl = new URL(`${base}/v1/sync/pull`)
  pullUrl.searchParams.set('clientId', meta.clientId)
  if (meta.cursor) pullUrl.searchParams.set('cursor', meta.cursor)
  const pullRes = await fetch(pullUrl.toString())
  if (!pullRes.ok) throw new Error(`同步拉取失败：${pullRes.status}`)
  const pullData = await pullRes.json().catch(() => ({})) as {
    cursor?: string
    operations?: SyncOperation[]
  }
  if (Array.isArray(pullData.operations) && pullData.operations.length) {
    const result = applyRemoteSyncOperations(pullData.operations)
    pulled = pullData.operations.length
    applied = result.applied
  }
  if (typeof pullData.cursor === 'string') meta.cursor = pullData.cursor
  meta.lastSyncAt = new Date().toISOString()
  saveClientSyncMeta(meta)
  return { pushed, pulled, applied, skipped: false }
}

export function collectReaderRecords(): Record<string, string> {
  const records: Record<string, string> = {}
  if (!isBrowser()) return records
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (!key || !key.startsWith(READER_STORAGE_NAMESPACE)) continue
      const value = window.localStorage.getItem(key)
      if (value != null) records[key] = value
    }
  } catch {
    // 忽略存储访问异常
  }
  return records
}

export function exportClientCacheSnapshot(): ClientCacheSnapshot {
  const meta = getClientSyncMeta()
  return {
    app: 'book.eit.cc',
    schemaVersion: CLIENT_CACHE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    clientId: meta.clientId,
    preferences: {
      theme: readClientPreference('theme'),
      locale: readClientPreference('locale'),
    },
    readerRecords: collectReaderRecords(),
    pendingOperations: getPendingSyncOperations(),
  }
}

function mergeReaderRecords(key: string, incoming: string, existing: string | null): string {
  if (!existing) return incoming
  try {
    const info = parseReaderStorageKey(key)
    const incomingEnv = parseEnvelope(incoming)
    const existingEnv = parseEnvelope(existing)
    if (!info || !incomingEnv || !existingEnv) return incoming
    const version = Math.max(incomingEnv.v, existingEnv.v)
    if (info.kind === 'highlights' || info.kind === 'bookmarks') {
      const oldItems = Array.isArray(existingEnv.data) ? existingEnv.data : []
      const newItems = Array.isArray(incomingEnv.data) ? incomingEnv.data : []
      return encodeEnvelope({ v: version, data: mergeById(oldItems, newItems) })
    }
    if (info.kind === 'progress') {
      const oldData = (existingEnv.data ?? {}) as { chapters?: Record<string, { updatedAt?: string }>, last?: { updatedAt?: string } }
      const newData = (incomingEnv.data ?? {}) as { bookId?: string, chapters?: Record<string, { updatedAt?: string }>, last?: { updatedAt?: string } }
      const chapters: Record<string, unknown> = { ...(oldData.chapters ?? {}) }
      for (const [id, chapter] of Object.entries(newData.chapters ?? {})) {
        const cur = chapters[id] as { updatedAt?: string } | undefined
        if (!cur || (chapter.updatedAt ?? '') >= (cur.updatedAt ?? '')) chapters[id] = chapter
      }
      const last = oldData.last && newData.last
        ? ((newData.last.updatedAt ?? '') >= (oldData.last.updatedAt ?? '') ? newData.last : oldData.last)
        : (oldData.last ?? newData.last)
      return encodeEnvelope({ v: version, data: { bookId: newData.bookId ?? (existingEnv.data as { bookId?: string })?.bookId, chapters, ...(last ? { last } : {}) } })
    }
    if (info.kind === 'settings' || info.kind === 'pad' || info.kind === 'layout') {
      const oldUpdated = (existingEnv.data as { updatedAt?: string } | undefined)?.updatedAt ?? ''
      const newUpdated = (incomingEnv.data as { updatedAt?: string } | undefined)?.updatedAt ?? ''
      return encodeEnvelope({ v: version, data: newUpdated >= oldUpdated ? incomingEnv.data : existingEnv.data })
    }
  } catch {
    // 合并失败时回退到远端数据
  }
  return incoming
}

export function importClientCacheSnapshot(
  input: string | ClientCacheSnapshot,
  mode: 'merge' | 'replace' = 'merge',
) {
  const snapshot = typeof input === 'string'
    ? JSON.parse(input) as ClientCacheSnapshot
    : input
  if (!snapshot || snapshot.app !== 'book.eit.cc' || !snapshot.readerRecords) {
    throw new Error('不是有效的书站缓存快照')
  }
  const touched = new Set<string>()
  if (snapshot.preferences?.theme === 'light' || snapshot.preferences?.theme === 'dark') {
    safeSetRaw(PREFERENCE_STORAGE_KEYS.theme, snapshot.preferences.theme)
    touched.add(PREFERENCE_STORAGE_KEYS.theme)
  }
  if (snapshot.preferences?.locale === 'zh-CN' || snapshot.preferences?.locale === 'en-US') {
    safeSetRaw(PREFERENCE_STORAGE_KEYS.locale, snapshot.preferences.locale)
    touched.add(PREFERENCE_STORAGE_KEYS.locale)
  }
  if (mode === 'replace') {
    for (const key of Object.keys(collectReaderRecords())) {
      applyRemoteValue(key, null)
      touched.add(key)
    }
  }
  for (const [key, incoming] of Object.entries(snapshot.readerRecords)) {
    if (!key.startsWith(READER_STORAGE_NAMESPACE) || typeof incoming !== 'string') continue
    const existing = mode === 'merge' ? safeGetRaw(key) : null
    const next = mode === 'merge' ? mergeReaderRecords(key, incoming, existing) : incoming
    applyRemoteValue(key, next)
    touched.add(key)
  }
  if (sharedAdapter?.notify) {
    if (touched.size === 0) sharedAdapter.notify?.(null)
    else touched.forEach((key) => sharedAdapter?.notify?.(key))
  }
  emitClientCache({ type: 'remote', count: touched.size })
  return { restored: touched.size }
}
