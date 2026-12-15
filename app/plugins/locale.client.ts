import { LOCALE_STORAGE_KEY, useLocale } from '../composables/useLocale'

export default defineNuxtPlugin(() => {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (saved === 'en-US') {
      useLocale().loadLocale('en-US')
    }
  } catch {
    // 忽略本地存储异常
  }
})
