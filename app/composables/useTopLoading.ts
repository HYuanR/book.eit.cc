export function useTopLoading() {
  const reasons = useState<string[]>('top-loading-reasons', () => [])
  const active = computed(() => reasons.value.length > 0)

  function begin(reason = 'manual') {
    if (!reasons.value.includes(reason)) {
      reasons.value = [...reasons.value, reason]
    }
  }

  function end(reason = 'manual') {
    reasons.value = reasons.value.filter((item) => item !== reason)
  }

  function clear() {
    reasons.value = []
  }

  return { active, reasons, begin, end, clear }
}
