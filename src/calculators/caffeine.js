import {
  clampNumber, describeMinutes, isTime, minutesBetween, queryNumber, queryTime, roundTo, toMinutes, toTime,
} from './time.js'

// 카페인 반감기는 사람마다 3~7시간으로 다르며, 계산은 흔히 쓰는 약 5시간을 쓴다.
export const caffeineHalfLife = 5
export const maxCups = 6
export const maxDose = 1200

export const drinks = [
  { id: 'americano', name: '아메리카노', mg: 150 },
  { id: 'espresso', name: '에스프레소 1샷', mg: 75 },
  { id: 'coldbrew', name: '콜드브루', mg: 200 },
  { id: 'energy', name: '에너지드링크', mg: 100 },
  { id: 'tea', name: '녹차·밀크티', mg: 45 },
]

export const limits = [
  { id: '50', mg: 50, label: '잔류 50mg 이하', short: '마지노선' },
  { id: '25', mg: 25, label: '잔류 25mg 이하', short: '클린' },
]

export const defaultCaffeine = {
  bed: '00:00', drink: 'americano', cups: '1', last: '15:00', limit: '50',
}

export function findDrink(id) {
  return drinks.find((drink) => drink.id === id) ?? drinks[0]
}

export function findLimit(id) {
  return limits.find((limit) => limit.id === String(id)) ?? limits[0]
}

export function doseOf({ drink, cups }) {
  return findDrink(drink).mg * Math.round(clampNumber(cups, 1, maxCups, 1))
}

// 섭취 후 minutes가 지났을 때 몸에 남은 양.
export function residualAt(dose, minutes) {
  return dose * 0.5 ** (minutes / (caffeineHalfLife * 60))
}

// 취침 시 잔류량이 limitMg 이하가 되려면 취침 몇 시간 전까지 마셔야 하는지.
export function cutoffHours(dose, limitMg) {
  if (!(dose > limitMg)) return 0
  return caffeineHalfLife * Math.log2(dose / limitMg)
}

export function formatMg(mg) {
  if (!Number.isFinite(mg)) return '—'
  if (mg >= 10) return `${Math.round(mg)}mg`
  if (mg >= 1) return `${mg.toFixed(1)}mg`
  if (mg > 0) return '1mg 미만'
  return '0mg'
}

export function caffeineVerdict(residual) {
  if (residual <= 25) {
    return { level: 'safe', label: '안전', text: '취침 시 남는 양이 적어요. 수면 방해 가능성은 낮은 편입니다.' }
  }
  if (residual <= 50) {
    return { level: 'warn', label: '주의', text: '잠은 들 수 있어도 깊은 잠이 줄 수 있는 양이에요.' }
  }
  if (residual <= 100) {
    return { level: 'alert', label: '각성', text: '취침 시각에도 또렷할 수 있어요. 잠들기까지 오래 걸릴 수 있습니다.' }
  }
  return { level: 'alert', label: '강한 각성', text: '몸에서 카페인이 거의 빠지지 않은 상태예요. 잠들기 어려울 수 있습니다.' }
}

export function caffeinePlan(params = {}) {
  const bed = isTime(params.bed) ? params.bed : defaultCaffeine.bed
  const last = isTime(params.last) ? params.last : defaultCaffeine.last
  const drink = findDrink(params.drink)
  const cups = Math.round(clampNumber(params.cups, 1, maxCups, 1))
  const limit = findLimit(params.limit)
  const dose = drink.mg * cups
  const elapsed = minutesBetween(last, bed)
  const residual = residualAt(dose, elapsed)
  const verdict = caffeineVerdict(residual)
  const hoursToLimit = cutoffHours(dose, limit.mg)
  const cutoff = toTime(roundTo(toMinutes(bed) - hoursToLimit * 60))
  const other = limit.mg === 50 ? findLimit('25') : findLimit('50')
  const otherCutoff = toTime(roundTo(toMinutes(bed) - cutoffHours(dose, other.mg) * 60))
  const cutoff50 = toTime(roundTo(toMinutes(bed) - cutoffHours(dose, 50) * 60))
  const cutoff25 = toTime(roundTo(toMinutes(bed) - cutoffHours(dose, 25) * 60))
  const clearHours = cutoffHours(dose, 25)
  const outHours = dose > 1 ? caffeineHalfLife * Math.log2(dose) : 0

  const marks = [0, 5, 10, 15, 20]
  const elapsedHours = elapsed / 60
  if (!marks.some((hour) => Math.abs(hour - elapsedHours) < 0.01)) marks.push(elapsedHours)
  const timeline = marks
    .sort((a, b) => a - b)
    .map((hour) => {
      const minutes = Math.round(hour * 60)
      const clock = toMinutes(last) + minutes
      const isBedtime = Math.abs(hour - elapsedHours) < 0.01
      const mg = residualAt(dose, minutes)
      return {
        key: `${hour}`,
        clock: toTime(clock),
        nextDay: clock >= 1440,
        mg,
        mgText: formatMg(mg),
        label: hour === 0 ? '섭취' : isBedtime ? '취침' : `${describeMinutes(minutes)} 후`,
        isBedtime,
        tone: mg <= 25 ? 'safe' : mg <= 50 ? 'warn' : 'alert',
      }
    })

  return {
    bed, last, drink, cups, limit, dose, elapsed, elapsedHours,
    residual, residualText: formatMg(residual), verdict,
    cutoff, cutoffHours: hoursToLimit, overLimit: elapsed < hoursToLimit * 60,
    other, otherCutoff, cutoff50, cutoff25, clearHours, clearAt: toTime(toMinutes(bed) - clearHours * 60),
    outAt: toTime(toMinutes(last) + outHours * 60),
    timeline,
  }
}

export function restoreCaffeine(search) {
  const query = new URLSearchParams(search)
  const drink = findDrink(query.get('cfDrink'))
  const limit = findLimit(query.get('cfLimit'))
  return {
    bed: queryTime(query, 'cfBed', defaultCaffeine.bed),
    drink: drink.id,
    cups: String(Math.round(queryNumber(query, 'cfCups', 1, maxCups, defaultCaffeine.cups))),
    last: queryTime(query, 'cfLast', defaultCaffeine.last),
    limit: limit.id,
  }
}

export function caffeineQuery(params = {}) {
  const bed = isTime(params.bed) ? params.bed : defaultCaffeine.bed
  const last = isTime(params.last) ? params.last : defaultCaffeine.last
  const cups = Math.round(clampNumber(params.cups, 1, maxCups, defaultCaffeine.cups))
  return [
    'tool=caffeine',
    `cfBed=${bed}`,
    `cfDrink=${findDrink(params.drink).id}`,
    `cfCups=${cups}`,
    `cfLast=${last}`,
    `cfLimit=${findLimit(params.limit).id}`,
  ].join('&')
}
