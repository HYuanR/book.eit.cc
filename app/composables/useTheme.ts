import { readClientPreference, writeClientPreference } from '../utils/clientCache'

export type ThemeMode = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'book-theme'

export function useTheme() {
  const theme = useState<ThemeMode>('theme', () => 'light')
  const isDark = computed(() => theme.value === 'dark')

  function readStoredTheme(): ThemeMode | null {
    if (!import.meta.client) return null

    const saved = readClientPreference('theme')
    return saved === 'light' || saved === 'dark' ? saved : null
  }

  function applyTheme(mode: ThemeMode, persist = true) {
    theme.value = mode

    if (!import.meta.client) return

    document.documentElement.dataset.theme = mode
    document.documentElement.classList.toggle('dark', mode === 'dark')
    document.documentElement.classList.toggle('light', mode === 'light')

    if (persist) {
      writeClientPreference('theme', mode)
    }
  }

  function initTheme() {
    if (!import.meta.client) return

    const current = document.documentElement.dataset.theme
    const initial =
      readStoredTheme()
      ?? (current === 'light' || current === 'dark' ? current : null)
      ?? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light')

    applyTheme(initial, false)
  }

  function setTheme(mode: ThemeMode) {
    applyTheme(mode)
  }

  function toggleTheme() {
    applyTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  return {
    theme,
    isDark,
    initTheme,
    setTheme,
    toggleTheme,
  }
}
