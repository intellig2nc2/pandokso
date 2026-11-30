import { clampNumber, describeMinutes, describeHours, queryNumber, round1 } from './time.js'

// 주말 몰아자기로 당길 수 있는 보충은 하루 2시간까지로 본다. 그 이상 늘리면 오히려 리듬이 밀린다.
export const weekendCatchCap = 2
export const recoveryMinMinutes = 30
export const recoveryMaxMinutes = 45

export const defaultDebt = { ideal: 7.5, weekday: 5.5, weekdays: 5, weekend: 9 }

export function debtGrade(hours) {
  if (hours <= 0) return { level: 'safe', label: '정산 완료' }
  if (hours < 5) return { level: 'safe', label: '가벼운 빚' }
  if (hours < 10) return { level: 'warn', label: '누적 빚' }
  if (hours < 15) return { level: 'alert', label: '뇌 대출' }
  return { level: 'alert', label: '회복 우선' }
}

export function debtHeadline(hours) {
  if (hours <= 0) return '이번 주 수면은 정산 완료'
  if (hours < 5) return `빚 ${describeHours(hours)} — 주말 한 번이면 정리돼요`
  if (hours < 10) return `${describeHours(hours)} 누적 — 집중력이 먼저 떨어져요`
  return `지금 뇌가 ${describeHours(hours)} 대출 중`
}

// 남은 빚을 다음 주 하루 30~45분씩 앞당겨 갚는 플랜.
export function recoveryPlan(hours) {
  const minutes = Math.round(Math.max(0, hours) * 60)
  if (!minutes) {
    return { days: 0, perDay: 0, covered: 0, overflow: 0, rows: [], text: '이번 주는 다 갚았어요. 다음 주도 주중 30분 여유를 지켜 주세요.' }
  }
  const perDay = Math.min(recoveryMaxMinutes, Math.max(recoveryMinMinutes, Math.ceil(minutes / 7)))
  const needed = Math.ceil(minutes / perDay)
  const usedDays = Math.min(7, needed)
  const covered = usedDays * perDay
  const overflow = Math.max(0, minutes - covered)
  const rows = ['월', '화', '수', '목', '금', '토', '일'].map((day, index) => ({
    day,
    minutes: index < usedDays ? perDay : 0,
  }))
  const text = overflow
    ? `하루 ${perDay}분씩 7일을 채워도 ${describeMinutes(overflow)}이 남아요. 주말 20분 낮잠으로 조금씩 보태면 됩니다.`
    : `다음 주 ${needed}일 동안 하루 ${perDay}분씩 자기 시작을 앞당기면 다 갚아요.`
  return { days: needed, perDay, covered, overflow, rows, text }
}

export function sleepDebtPlan(params = {}) {
  const ideal = clampNumber(params.ideal, 4, 12, defaultDebt.ideal)
  const weekday = clampNumber(params.weekday, 0, 14, defaultDebt.weekday)
  const weekdays = Math.round(clampNumber(params.weekdays, 1, 7, defaultDebt.weekdays))
  const weekend = clampNumber(params.weekend, 0, 14, defaultDebt.weekend)
  const weekendDays = 7 - weekdays

  const deficitPerWeekday = Math.max(0, ideal - weekday)
  const debt = round1(deficitPerWeekday * weekdays)
  const weekendGap = Math.max(0, weekend - ideal)
  const catchPerDay = Math.min(weekendGap, weekendCatchCap)
  const repayment = round1(catchPerDay * weekendDays)
  const remaining = round1(Math.max(0, debt - repayment))
  const weeklyNeed = round1(ideal * 7)
  const weeklyActual = round1(weekday * weekdays + weekend * weekendDays)

  return {
    ideal, weekday, weekdays, weekend, weekendDays,
    deficitPerWeekday: round1(deficitPerWeekday),
    debt, weekNeed: weeklyNeed, weekActual: weeklyActual,
    catchPerDay: round1(catchPerDay), repayment, remaining,
    grade: debtGrade(debt),
    headline: debtHeadline(debt),
    remainingHeadline: remaining > 0 ? `주말 몰아자기 후에도 ${describeHours(remaining)} 남아요` : '주말 몰아자기로 빚을 다 갚았어요',
    plan: recoveryPlan(remaining),
    fill: weeklyNeed ? Math.min(1, debt / weeklyNeed) : 0,
  }
}

export function restoreDebt(search) {
  const query = new URLSearchParams(search)
  return {
    ideal: String(queryNumber(query, 'ideal', 4, 12, defaultDebt.ideal)),
    weekday: String(queryNumber(query, 'wdAvg', 0, 14, defaultDebt.weekday)),
    weekdays: String(Math.round(queryNumber(query, 'wdDays', 1, 7, defaultDebt.weekdays))),
    weekend: String(queryNumber(query, 'weSleep', 0, 14, defaultDebt.weekend)),
  }
}

export function debtQuery(params = {}) {
  const ideal = clampNumber(params.ideal, 4, 12, defaultDebt.ideal)
  const weekday = clampNumber(params.weekday, 0, 14, defaultDebt.weekday)
  const weekdays = Math.round(clampNumber(params.weekdays, 1, 7, defaultDebt.weekdays))
  const weekend = clampNumber(params.weekend, 0, 14, defaultDebt.weekend)
  return [
    'tool=debt',
    `ideal=${ideal}`,
    `wdAvg=${weekday}`,
    `wdDays=${weekdays}`,
    `weSleep=${weekend}`,
  ].join('&')
}
