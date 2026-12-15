import {
  exportClientCacheSnapshot,
  getPendingSyncOperations,
  importClientCacheSnapshot,
  syncClientCache,
  type ClientCacheSnapshot,
} from '../utils/clientCache'

/**
 * 前端缓存/云端同步统一入口。
 * 当前默认关闭（config/resources.json -> sync.enabled = false），
 * 配置后端地址并开启后即可同步阅读器高亮、笔记、书签、进度、草稿和站点偏好。
 */
export function useClientSync() {
  const config = useResources()
  const syncing = ref(false)
  const lastError = ref<string | null>(null)
  const pendingCount = ref(0)

  function refreshPending() {
    pendingCount.value = getPendingSyncOperations().length
  }

  async function syncNow() {
    if (!import.meta.client) return { pushed: 0, pulled: 0, applied: 0, skipped: true }
    if (syncing.value) return null
    syncing.value = true
    lastError.value = null
    try {
      const result = await syncClientCache(config.sync)
      refreshPending()
      return result
    } catch (error) {
      lastError.value = error instanceof Error ? error.message : String(error)
      throw error
    } finally {
      syncing.value = false
    }
  }

  function exportSnapshot(): ClientCacheSnapshot {
    return exportClientCacheSnapshot()
  }

  function importSnapshot(input: string | ClientCacheSnapshot, mode: 'merge' | 'replace' = 'merge') {
    const result = importClientCacheSnapshot(input, mode)
    refreshPending()
    return result
  }

  refreshPending()

  return {
    syncing,
    lastError,
    pendingCount,
    syncNow,
    exportSnapshot,
    importSnapshot,
    refreshPending,
  }
}
