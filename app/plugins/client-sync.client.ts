import { useClientSync } from '../composables/useClientSync'
import { getPendingSyncOperations, subscribeClientCache } from '../utils/clientCache'

export default defineNuxtPlugin(() => {
  const config = useResources()
  const sync = useClientSync()
  let timer: ReturnType<typeof setTimeout> | null = null

  function schedule(delay = 900) {
    if (!config.sync.enabled || !config.sync.endpoint || sync.syncing.value) return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      sync.syncNow().catch(() => {
        // 同步失败不阻塞阅读，操作仍保留在本地 outbox 中
      })
    }, delay)
  }

  if (config.sync.enabled && config.sync.endpoint) {
    if (config.sync.autoSync !== false) {
      subscribeClientCache((event) => {
        if (event.type === 'operation') schedule()
      })
      window.addEventListener('online', () => schedule(0))
    }
    schedule(0)
  }

  // 预留统一调试/接入入口：后续配置后端后可直接调用，也方便导出/导入本地缓存。
  ;(window as Window & { __bookCacheSync?: unknown }).__bookCacheSync = {
    exportSnapshot: () => sync.exportSnapshot(),
    importSnapshot: (input: string | object, mode: 'merge' | 'replace' = 'merge') =>
      sync.importSnapshot(input as Parameters<typeof sync.importSnapshot>[0], mode),
    syncNow: () => sync.syncNow(),
    pendingOperations: () => getPendingSyncOperations(),
    refreshPending: () => sync.refreshPending(),
  }
})
