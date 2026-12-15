export interface UptimeParts {
  years: number
  months: number
  days: number
  hours: number
  minutes: number
  seconds: number
}

const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000

export function calculateUptime(start: Date, end: Date): UptimeParts {
  // 统一按北京时间计算日历年月日，避免访问者所在时区影响结果
  const startAt = new Date(start.getTime() + SHANGHAI_OFFSET_MS)
  const endAt = new Date(end.getTime() + SHANGHAI_OFFSET_MS)

  let years = endAt.getUTCFullYear() - startAt.getUTCFullYear()
  let months = endAt.getUTCMonth() - startAt.getUTCMonth()
  let days = endAt.getUTCDate() - startAt.getUTCDate()
  let hours = endAt.getUTCHours() - startAt.getUTCHours()
  let minutes = endAt.getUTCMinutes() - startAt.getUTCMinutes()
  let seconds = endAt.getUTCSeconds() - startAt.getUTCSeconds()

  if (seconds < 0) {
    seconds += 60
    minutes -= 1
  }

  if (minutes < 0) {
    minutes += 60
    hours -= 1
  }

  if (hours < 0) {
    hours += 24
    days -= 1
  }

  if (days < 0) {
    months -= 1
    const daysInPrevMonth = new Date(
      Date.UTC(endAt.getUTCFullYear(), endAt.getUTCMonth(), 0),
    ).getUTCDate()
    days += daysInPrevMonth
  }

  if (months < 0) {
    months += 12
    years -= 1
  }

  return { years, months, days, hours, minutes, seconds }
}

export function useUptime(startIso: string) {
  const uptime = ref<UptimeParts | null>(null)
  let timer: ReturnType<typeof setInterval> | null = null

  const update = () => {
    uptime.value = calculateUptime(new Date(startIso), new Date())
  }

  onMounted(() => {
    update()
    timer = setInterval(update, 1000)
  })

  onBeforeUnmount(() => {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  })

  return {
    uptime,
  }
}
