// 단편 시리즈 계산기가 함께 쓰는 시각·숫자 도우미.
export const dayMinutes = 24 * 60

export const wrap = (minute) => ((minute % dayMinutes) + dayMinutes) % dayMinutes

export function toMinutes(value) {
  if (typeof value !== 'string') return NaN
  const [hours, minutes] = value.split(':').map(Number)
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return NaN
  return hours * 60 + minutes
}

export function toTime(minute) {
  const clock = wrap(Math.round(minute))
  return `${String(Math.floor(clock / 60)).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}`
}

export function isTime(value) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value ?? '')
}

// from에서 to까지 흐르는 시간(분). 자정을 넘겨도 이어서 센다.
export function minutesBetween(from, to) {
  const start = toMinutes(from)
  const end = toMinutes(to)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return NaN
  return wrap(end - start)
}

export function describeMinutes(total) {
  const minutes = Math.round(Math.max(0, Number(total) || 0))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest}분`
  return rest ? `${hours}시간 ${rest}분` : `${hours}시간`
}

export function describeHours(hours) {
  return describeMinutes(Math.round((Number(hours) || 0) * 60))
}

export function roundTo(minute, step = 5) {
  return Math.floor(minute / step) * step
}

export function round1(value) {
  return Math.round(value * 10) / 10
}

export function clampNumber(value, min, max, fallback) {
  if (value === null || value === undefined || value === '') return fallback
  const number = Number(String(value).replace(',', '.'))
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, number))
}

export function queryTime(query, key, fallback) {
  const value = query.get(key)
  return isTime(value) ? value : fallback
}

export function queryNumber(query, key, min, max, fallback) {
  const value = query.get(key)
  if (value === null || value.trim() === '') return fallback
  return clampNumber(value, min, max, fallback)
}

export function toneFor(value, safeMax, warnMax) {
  if (value <= safeMax) return 'safe'
  return value <= warnMax ? 'warn' : 'alert'
}
