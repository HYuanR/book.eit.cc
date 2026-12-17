type UmamiData = Record<string, string | number>

interface UmamiTracker {
  track: (event: string, data?: UmamiData) => void
}

declare global {
  interface Window {
    umami?: UmamiTracker
    __umamiEventQueue?: Array<[string, UmamiData | undefined]>
    __umamiFlushTimer?: number
  }
}

/**
 * 静默上报 Umami 自定义事件。脚本尚未加载完成时先入队，最多等待约 10 秒。
 */
export function trackUmamiEvent(name: string, data?: UmamiData) {
  if (typeof window === 'undefined') return
  const w = window
  if (w.umami && typeof w.umami.track === 'function') {
    try {
      w.umami.track(name, data)
    } catch {
      // 忽略统计异常
    }
    return
  }
  if (!w.__umamiEventQueue) w.__umamiEventQueue = []
  w.__umamiEventQueue.push([name, data])
  if (w.__umamiFlushTimer) return
  let tries = 0
  w.__umamiFlushTimer = window.setInterval(() => {
    tries += 1
    if (w.umami && typeof w.umami.track === 'function') {
      const queue = w.__umamiEventQueue || []
      for (const [eventName, payload] of queue) {
        try {
          w.umami.track(eventName, payload)
        } catch {
          // 忽略统计异常
        }
      }
      w.__umamiEventQueue = []
      if (w.__umamiFlushTimer) window.clearInterval(w.__umamiFlushTimer)
      w.__umamiFlushTimer = 0
    } else if (tries > 50) {
      if (w.__umamiFlushTimer) window.clearInterval(w.__umamiFlushTimer)
      w.__umamiFlushTimer = 0
      w.__umamiEventQueue = []
    }
  }, 200)
}
