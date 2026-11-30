import {
  clampNumber, describeMinutes, isTime, minutesBetween, queryNumber, queryTime, toMinutes, toTime, wrap,
} from './time.js'

// 야간 근무자는 낮에 나눠 자는 쪽이 리듬에 덜 무리다. 하루 목표 7시간 30분을 낮 수면 6시간 + 출근 전 90분으로 나눈다.
export const mainSleepMinutes = 360
export const preShiftNapMinutes = 90
export const maxNights = 14
export const maxCommute = 180

export const defaultShift = { start: '22:00', end: '06:00', nights: '3', commute: '30' }

export function shiftPlan(params = {}) {
  const start = isTime(params.start) ? params.start : defaultShift.start
  const end = isTime(params.end) ? params.end : defaultShift.end
  const nights = Math.round(clampNumber(params.nights, 1, maxNights, 3))
  const commute = Math.round(clampNumber(params.commute, 0, maxCommute, 30))

  const length = minutesBetween(start, end)
  const home = wrap(toMinutes(end) + commute)
  const bed = wrap(home + 30)
  const wake = wrap(bed + mainSleepMinutes)
  const preNapEnd = wrap(toMinutes(start) - commute - 60)
  const preNapStart = wrap(preNapEnd - preShiftNapMinutes)
  const awakeBeforeShift = wrap(toMinutes(start) - (bed + mainSleepMinutes))

  const adaptationDays = Math.min(4, Math.max(1, Math.round(nights / 2) + 1))
  const load = nights >= 5 ? 'alert' : nights >= 3 ? 'warn' : 'safe'
  const loadText = nights >= 5
    ? '몸이 야간 리듬으로 넘어간 단계예요. 끝난 뒤 복귀에 3~4일 걸립니다.'
    : nights >= 3
      ? '야간 리듬으로 넘어가는 중이에요. 근무 중 낮잠을 짧게 보태면 덜 무겁습니다.'
      : '아직 리듬이 크게 넘어가지 않아 복귀가 비교적 수월해요.'

  const light = [
    { key: 'home', label: '퇴근길', value: `${end}~${toTime(home)}`, text: '선글라스로 아침 햇빛을 줄이고, 해가 뜨기 전에 들어가기' },
    { key: 'bed', label: '귀가 후', value: `${toTime(bed)}`, text: '암막 커튼을 치고 바로 눕기 · 6시간 블록' },
    { key: 'wake', label: '기상 직후', value: `${toTime(wake)}`, text: '15~30분 밝은 빛(창가·산책)으로 리듬 고정' },
    { key: 'nap', label: '출근 전', value: `${toTime(preNapStart)}~${toTime(preNapEnd)}`, text: '90분 보충 낮잠 후 바로 출근 준비' },
  ]

  const recovery = [
    { key: 'out', time: end, label: '마지막 근무 종료', text: `귀가 ${toTime(home)}` },
    { key: 'sleep', time: `${toTime(bed)}~${toTime(bed + 180)}`, label: '회복 수면', text: '3시간 이내로 짧게 — 길게 자면 밤잠이 밀려요' },
    { key: 'sun', time: '11:00~12:00', label: '햇빛', text: '밖에서 20~30분, 가능하면 산책' },
    { key: 'night', time: '22:30~23:00', label: '취침', text: '평소보다 조금 늦어도 한 번에 자기' },
    { key: 'morning', time: '07:00', label: '기상', text: `다음 날부터 평소 기상 유지 (복귀 약 ${adaptationDays}일)` },
  ]

  return {
    start, end, nights, commute,
    length, lengthText: describeMinutes(length),
    home: toTime(home), bed: toTime(bed), wake: toTime(wake),
    mainSleep: mainSleepMinutes, mainSleepText: describeMinutes(mainSleepMinutes),
    preNapStart: toTime(preNapStart), preNapEnd: toTime(preNapEnd),
    awakeBeforeShift: describeMinutes(awakeBeforeShift),
    adaptationDays, load, loadText, light, recovery,
    golden: `${toTime(bed)} → ${toTime(wake)}`,
    valid: length > 0,
  }
}

export function restoreShift(search) {
  const query = new URLSearchParams(search)
  return {
    start: queryTime(query, 'shiftStart', defaultShift.start),
    end: queryTime(query, 'shiftEnd', defaultShift.end),
    nights: String(Math.round(queryNumber(query, 'nights', 1, maxNights, 3))),
    commute: String(Math.round(queryNumber(query, 'commute', 0, maxCommute, 30))),
  }
}

export function shiftQuery(params = {}) {
  const start = isTime(params.start) ? params.start : defaultShift.start
  const end = isTime(params.end) ? params.end : defaultShift.end
  const nights = Math.round(clampNumber(params.nights, 1, maxNights, 3))
  const commute = Math.round(clampNumber(params.commute, 0, maxCommute, 30))
  return [
    'tool=shift',
    `shiftStart=${start}`,
    `shiftEnd=${end}`,
    `nights=${nights}`,
    `commute=${commute}`,
  ].join('&')
}
