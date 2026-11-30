import {
  clampNumber, describeMinutes, isTime, queryNumber, queryTime, toMinutes, toTime,
} from './time.js'

export const napOptions = [
  { id: 'none', label: '없음', minutes: 0 },
  { id: 'short', label: '20분', minutes: 20 },
  { id: 'cycle', label: '90분', minutes: 90 },
]

export const defaultAllnighter = { rise: '08:00', due: '09:00', dueDay: '1', nap: 'none' }

export function findNapOption(id) {
  return napOptions.find((option) => option.id === id) ?? napOptions[0]
}

// 17시간 각성 ≈ 혈중알코올 0.05%, 24시간 ≈ 0.10% 수준의 수행 저하를 보였다는 연구(Dawson & Reid, 1997)를 참고 지표로만 쓴다.
export function impairment(hours) {
  if (hours < 16) {
    return { level: 'safe', label: '경계', ref: '—', text: '아직 참을 만한 구간이지만 집중력은 이미 떨어지기 시작해요.' }
  }
  if (hours < 18) {
    return { level: 'warn', label: '≈ 0.05%', ref: '17시간 ≈ 0.05%', text: '17시간 각성은 혈중알코올 0.05%와 비슷한 수행 저하를 보인 연구가 있어요.' }
  }
  if (hours < 21) {
    return { level: 'alert', label: '0.05~0.08%', ref: '18~20시간', text: '판단과 반응이 눈에 띄게 느려지는 구간이에요. 운전·중요 결정은 피하세요.' }
  }
  if (hours < 24) {
    return { level: 'alert', label: '≈ 0.08%', ref: '21~23시간', text: '졸음이 몰려오고 미세수면(순간적으로 깜빡 잠)이 나타날 수 있어요.' }
  }
  return { level: 'alert', label: '≈ 0.10% 이상', ref: '24시간 이상', text: '24시간 각성은 혈중알코올 0.10% 수준에 견줄 만큼 판단이 흐려진다는 연구가 있어요.' }
}

// 마감이 끝난 뒤 오늘 밤 리듬을 크게 밀지 않는 최소 회복 수면.
export function recoverySleep(due) {
  const hour = toMinutes(due) / 60
  if (hour >= 6 && hour < 12) {
    return {
      start: due, minutes: 90, end: toTime(toMinutes(due) + 90), level: 'warn', label: '90분 한 사이클',
      text: '아침에 끝났다면 90분 한 사이클만 자고 일어나 오전 햇빛을 쬐세요. 오늘 밤은 평소보다 1시간 이상 늦추지 않습니다.',
    }
  }
  if (hour >= 12 && hour < 18) {
    return {
      start: due, minutes: 20, end: toTime(toMinutes(due) + 20), level: 'safe', label: '20분 파워냅',
      text: '오후에 끝났다면 90분은 밤잠을 밀어낼 수 있어요. 20분만 자고 밤에는 평소 시각에 잡니다.',
    }
  }
  return {
    start: due, minutes: 420, end: toTime(toMinutes(due) + 420), level: 'safe', label: '바로 취침',
    text: '마감이 이미 밤이라면 그때가 취침 시간이에요. 7시간 안팎을 자고 다음 날 기상은 평소대로 맞추세요.',
  }
}

export function allnighterPlan(params = {}) {
  const rise = isTime(params.rise) ? params.rise : defaultAllnighter.rise
  const due = isTime(params.due) ? params.due : defaultAllnighter.due
  const dueDay = clampNumber(params.dueDay, 0, 1, 1)
  const nap = findNapOption(params.nap)
  const total = toMinutes(due) + dueDay * 24 * 60 - toMinutes(rise)
  if (total <= 0) return null

  const continuous = Math.max(0, total - nap.minutes)
  const awakeHours = continuous / 60
  const rating = impairment(awakeHours)
  const risk = rating.level
  const dueLabel = dueDay === 1 ? '익일' : '오늘'

  const rows = [{ key: 'rise', time: rise, label: '마지막 기상', note: '각성 0시간', tone: 'safe' }]
  const dayMark = (minutes) => (minutes >= 2880 ? '2일 뒤 ' : minutes >= 1440 ? '익일 ' : '')
  const warnAt = toMinutes(rise) + 16 * 60
  if (warnAt < toMinutes(rise) + total) {
    rows.push({
      key: 'warn', time: `${dayMark(warnAt)}${toTime(warnAt)}`, label: '판단 저하 시작', note: '각성 16시간 · 단순 작업 위주로', tone: 'warn',
    })
  }
  const dawn = 3 * 60
  const dawnOffset = (dawn - (toMinutes(rise) % (24 * 60)) + 24 * 60) % (24 * 60)
  if (dawnOffset <= total) {
    const dawnAt = toMinutes(rise) + dawnOffset
    rows.push({
      key: 'dawn', time: `${dayMark(dawnAt)}03:00`, label: '마의 새벽 3~5시', note: '체온·집중력 최저 · 미세수면 주의', tone: 'alert',
    })
  }
  rows.push({
    key: 'due', time: `${dueLabel} ${due}`, label: '마감', note: `각성 ${describeMinutes(total)}`, tone: risk,
  })

  return {
    rise, due, dueDay, dueLabel, nap,
    total, totalText: describeMinutes(total),
    continuous, continuousText: describeMinutes(continuous),
    hours: awakeHours,
    rating,
    rows,
    recovery: recoverySleep(due),
    overDay: total > 24 * 60,
  }
}

export function restoreAllnighter(search) {
  const query = new URLSearchParams(search)
  return {
    rise: queryTime(query, 'rise', defaultAllnighter.rise),
    due: queryTime(query, 'due', defaultAllnighter.due),
    dueDay: String(Math.round(queryNumber(query, 'dueDay', 0, 1, 1))),
    nap: findNapOption(query.get('napLen')).id,
  }
}

export function allnighterQuery(params = {}) {
  const rise = isTime(params.rise) ? params.rise : defaultAllnighter.rise
  const due = isTime(params.due) ? params.due : defaultAllnighter.due
  const dueDay = String(Math.round(clampNumber(params.dueDay, 0, 1, 1)))
  return [
    'tool=allnighter',
    `rise=${rise}`,
    `due=${due}`,
    `dueDay=${dueDay}`,
    `napLen=${findNapOption(params.nap).id}`,
  ].join('&')
}
