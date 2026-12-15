import { THEME_STORAGE_KEY, useTheme } from '../composables/useTheme'
import { readClientPreference } from '../utils/clientCache'

export default defineNuxtPlugin(() => {
  const { theme, initTheme } = useTheme()
  initTheme()

  function applyStoredTheme(value: string | null) {
    if (value !== 'light' && value !== 'dark') return
    if (theme.value === value) return
    theme.value = value
    document.documentElement.dataset.theme = value
    document.documentElement.classList.toggle('dark', value === 'dark')
    document.documentElement.classList.toggle('light', value === 'light')
  }

  window.addEventListener('storage', (event) => {
    if (event.key !== THEME_STORAGE_KEY) return
    applyStoredTheme(event.newValue)
  })

  // 云端/跨模块同步写入偏好后刷新界面主题
  window.addEventListener('book:cache-change', () => {
    applyStoredTheme(readClientPreference('theme'))
  })
})
