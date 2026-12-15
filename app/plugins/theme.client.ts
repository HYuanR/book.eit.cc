import { THEME_STORAGE_KEY, useTheme } from '../composables/useTheme'

export default defineNuxtPlugin(() => {
  const { theme, initTheme } = useTheme()
  initTheme()

  window.addEventListener('storage', (event) => {
    if (event.key !== THEME_STORAGE_KEY) return
    if (event.newValue !== 'light' && event.newValue !== 'dark') return

    theme.value = event.newValue
    document.documentElement.dataset.theme = event.newValue
  })
})
