import data from './data/fares.json' with { type: 'json' }

export const fareData = data

export function fareDate(updatedAt = fareData.updatedAt) {
  const [year, month, day] = String(updatedAt ?? '').split('-')
  if (!year || !month || !day) return ''
  return `${year}.${month}.${day}`
}

export function fareFor(airport) {
  const amount = Number(fareData.fares?.[String(airport ?? '').toUpperCase()])
  if (!Number.isFinite(amount) || amount <= 0) return null
  return {
    amount,
    text: formatFare(amount),
    note: `${fareData.origin ?? 'ICN'} 왕복 평균 · ${fareDate()} 기준`,
  }
}

export function formatFare(amount) {
  const wan = Math.round(Number(amount) / 10_000)
  if (!Number.isFinite(wan) || wan <= 0) return ''
  return `${wan.toLocaleString('ko-KR')}만 원`
}
