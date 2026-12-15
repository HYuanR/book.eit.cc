import { useLocale } from '../composables/useLocale'
import { readClientPreference } from '../utils/clientCache'

export default defineNuxtPlugin(() => {
  const saved = readClientPreference('locale')
  if (saved === 'en-US') {
    useLocale().loadLocale('en-US')
  }
})
