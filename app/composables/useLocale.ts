import zhCN from '../i18n/zh-CN.json'

export type LocaleCode = 'zh-CN' | 'en-US'

export const LOCALE_STORAGE_KEY = 'book-locale'

const loadedPacks: Partial<Record<LocaleCode, Record<string, unknown>>> = {
  'zh-CN': zhCN as Record<string, unknown>,
}

function resolveKey(source: Record<string, unknown>, key: string): string | undefined {
  const value = key.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object' && part in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[part]
    }
    return undefined
  }, source)
  return typeof value === 'string' ? value : undefined
}

export function useLocale() {
  const locale = useState<LocaleCode>('locale', () => 'zh-CN')
  const messages = useState<Record<string, unknown>>('locale-messages', () => zhCN as Record<string, unknown>)

  async function loadLocale(code: LocaleCode) {
    if (code === locale.value) return

    if (!loadedPacks[code]) {
      // 非默认语言包按需动态加载，不进入首屏包
      const mod = code === 'en-US'
        ? await import('../i18n/en-US.json')
        : await import('../i18n/zh-CN.json')
      loadedPacks[code] = mod.default as Record<string, unknown>
    }

    messages.value = loadedPacks[code]!
    locale.value = code

    if (import.meta.client) {
      try {
        localStorage.setItem(LOCALE_STORAGE_KEY, code)
      } catch {
        // 忽略本地存储异常
      }
      document.documentElement.lang = code === 'en-US' ? 'en' : 'zh-CN'
    }
  }

  function t(key: string, fallback?: string) {
    return resolveKey(messages.value, key) ?? fallback ?? key
  }

  return {
    locale,
    messages,
    loadLocale,
    t,
  }
}
