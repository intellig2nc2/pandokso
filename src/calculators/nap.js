import {
  describeMinutes, isTime, minutesBetween, queryTime, toMinutes, toTime,
} from './time.js'

// 눕고 잠들기까지 걸리는 시간을 5분으로 두고 기상 알람을 계산한다.
export const fallAsleepMinutes = 5
export const maxNapMinutes = 120

export const napModes = [
  {
    id: 'power',
    name: '20분 파워냅',
    minutes: 20,
    note: '얕은 잠에서 깨기',
    stageText: '입면 → 얕은 잠',
    stages: [
      { label: '얕은 잠', minutes: 20, tone: 'n2' },
    ],
  },
  {
    id: 'cycle',
    name: '90분 풀사이클',
    minutes: 90,
    note: '한 사이클 마치기',
    stageText: '입면 → 얕은 잠 → 깊은 잠 → REM',
    stages: [
      { label: '얕은 잠', minutes: 15, tone: 'n2' },
      { label: '깊은 잠', minutes: 35, tone: 'n3' },
      { label: 'REM', minutes: 40, tone: 'rem' },
    ],
  },
]

export const defaultNap = { start: '14:00', bed: '00:00', mode: 'power' }

export function findNapMode(id) {
  return napModes.find((mode) => mode.id === id) ?? napModes[0]
}

// 잠든 시간에 따른 수면 관성(자고 일어난 뒤 몽롱함) 위험도.
export function inertiaRisk(minutes) {
  if (minutes <= 30) {
    return { level: 'safe', label: '낮음', text: '얕은 잠에서 깨는 구간이라 몽롱함이 짧아요.' }
  }
  if (minutes <= 65) {
    return { level: 'alert', label: '높음', text: '깊은 잠 한가운데서 깨면 20~30분쯤 멍할 수 있어요.' }
  }
  if (minutes <= 85) {
    return { level: 'warn', label: '중간', text: '깊은 잠에서 빠져나오는 중이라 조금 느릴 수 있어요.' }
  }
  return { level: 'safe', label: '낮음', text: '한 사이클을 마치고 얕은 잠·REM에서 깨는 구간이에요.' }
}

export function napPlan(params = {}) {
  const mode = findNapMode(params.mode)
  const start = isTime(params.start) ? params.start : defaultNap.start
  const bed = isTime(params.bed) ? params.bed : defaultNap.bed
  const total = fallAsleepMinutes + mode.minutes
  const wake = toTime(toMinutes(start) + total)
  const wakeBare = toTime(toMinutes(start) + mode.minutes)
  const untilBed = minutesBetween(wake, bed)
  const startToBed = minutesBetween(start, bed)
  const risk = inertiaRisk(total)

  const warnings = []
  if (toMinutes(start) >= 15 * 60) {
    warnings.push({ level: 'warn', label: '늦은 낮잠', text: '15시 이후 낮잠은 밤잠이 늦어질 수 있어요.' })
  }
  if (startToBed < 7 * 60) {
    warnings.push({ level: 'alert', label: '취침 임박', text: `오늘 밤 취침까지 ${describeMinutes(startToBed)}뿐이에요. 낮잠이 밤잠을 밀어낼 수 있습니다.` })
  } else if (untilBed < 7 * 60) {
    warnings.push({ level: 'warn', label: '텀이 짧음', text: `깨고 나서 취침까지 ${describeMinutes(untilBed)}예요. 7시간을 두는 편이 좋아요.` })
  }
  if (!warnings.length) {
    warnings.push({ level: 'safe', label: '무난', text: `깨고 나서 밤 취침까지 ${describeMinutes(untilBed)} 남아 리듬을 해치지 않아요.` })
  }

  return {
    mode, start, bed, total, wake, wakeBare, untilBed, startToBed, risk, warnings,
    stageText: mode.stageText,
    stages: mode.stages,
    stageTotal: mode.stages.reduce((sum, stage) => sum + stage.minutes, 0),
  }
}

export function restoreNap(search) {
  const query = new URLSearchParams(search)
  return {
    start: queryTime(query, 'napStart', defaultNap.start),
    bed: queryTime(query, 'napBed', defaultNap.bed),
    mode: findNapMode(query.get('napMode')).id,
  }
}

export function napQuery(params = {}) {
  const start = isTime(params.start) ? params.start : defaultNap.start
  const bed = isTime(params.bed) ? params.bed : defaultNap.bed
  return [
    'tool=nap',
    `napStart=${start}`,
    `napBed=${bed}`,
    `napMode=${findNapMode(params.mode).id}`,
  ].join('&')
}
