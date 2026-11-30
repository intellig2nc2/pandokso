export const defaultTimes = { sleep: '08:00', wake: '16:00', ts: '00:00', tw: '08:00' }

export const cities = [
  [-11, 'PPG', 'PAGO PAGO', '파고파고'],
  [-10, 'HNL', 'HONOLULU', '호놀룰루'],
  [-9, 'ANC', 'ANCHORAGE', '앵커리지'],
  [-8, 'LAX', 'LOS ANGELES', '로스앤젤레스'],
  [-7, 'DEN', 'DENVER', '덴버'],
  [-6, 'ORD', 'CHICAGO', '시카고'],
  [-5, 'JFK', 'NEW YORK', '뉴욕'],
  [-4, 'SJU', 'SAN JUAN', '산후안'],
  [-3, 'EZE', 'BUENOS AIRES', '부에노스아이레스'],
  [-1, 'PDL', 'PONTA DELGADA', '폰타델가다'],
  [0, 'LHR', 'LONDON', '런던'],
  [1, 'CDG', 'PARIS', '파리'],
  [2, 'ATH', 'ATHENS', '아테네'],
  [3, 'IST', 'ISTANBUL', '이스탄불'],
  [4, 'DXB', 'DUBAI', '두바이'],
  [5, 'KHI', 'KARACHI', '카라치'],
  [6, 'DAC', 'DHAKA', '다카'],
  [7, 'BKK', 'BANGKOK', '방콕'],
  [8, 'SIN', 'SINGAPORE', '싱가포르'],
  [9, 'ICN', 'SEOUL', '서울'],
  [9, 'NRT', 'TOKYO', '도쿄'],
  [10, 'SYD', 'SYDNEY', '시드니'],
  [12, 'NAN', 'NADI', '난디'],
  [14, 'CXI', 'KIRITIMATI', '키리티마티'],
].map(([offset, airport, name, korean]) => ({ offset, airport, name, korean }))

const day = 24 * 60
const dayMs = day * 60_000
const wrap = (minute) => ((minute % day) + day) % day

function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function toTime(minute) {
  const clock = wrap(minute)
  const hours = String(Math.floor(clock / 60)).padStart(2, '0')
  return `${hours}:${String(clock % 60).padStart(2, '0')}`
}

export function isTime(value) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value ?? '')
}

export function restoreTimes(search) {
  const query = new URLSearchParams(search)
  return Object.fromEntries(Object.entries(defaultTimes).map(([key, fallback]) => {
    const value = query.get(key)
    return [key, isTime(value) ? value : fallback]
  }))
}

export const defaultName = '당신의 몸'
export const defaultCycle = 90
export const cycleMin = 60
export const cycleMax = 120
export const nameMaxLength = 16

export function normalizeCycle(value) {
  const minutes = Math.round(Number(value))
  if (!Number.isFinite(minutes) || minutes < cycleMin || minutes > cycleMax) return defaultCycle
  return minutes
}

export function cleanName(value) {
  const text = String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, nameMaxLength)
    .trim()
  return text || defaultName
}

export function restoreName(search) {
  return cleanName(new URLSearchParams(search).get('name'))
}

export function restoreCycle(search) {
  return normalizeCycle(new URLSearchParams(search).get('cycle'))
}

export function describeDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours}시간 ${rest}분` : `${hours}시간`
}

export const cycleChoices = [6, 5, 4]
export const defaultCycles = 5

export function recommendBedtimes(wake, cycle = defaultCycle) {
  if (!isTime(wake)) return []
  const step = normalizeCycle(cycle)
  const end = toMinutes(wake)
  return cycleChoices.map((cycles) => {
    const minutes = cycles * step
    return { cycles, minutes, bedtime: toTime(end - minutes), duration: describeDuration(minutes) }
  })
}

// 목표 기상과 수면주기·사이클 수로 취침 시각을 정한다. 사용자는 기상 시각만 입력한다.
export function bedtimeFor(wake, cycle = defaultCycle, cycles = defaultCycles) {
  if (!isTime(wake)) return null
  const count = cycleChoices.includes(Number(cycles)) ? Number(cycles) : defaultCycles
  return toTime(toMinutes(wake) - count * normalizeCycle(cycle))
}

// 저장된 취침 시각이 몇 사이클에 해당하는지 되돌려 사이클 칩 선택을 복원한다.
export function cyclesFor(bedtime, wake, cycle = defaultCycle) {
  if (!isTime(bedtime) || !isTime(wake)) return defaultCycles
  const step = normalizeCycle(cycle)
  const minutes = wrap(toMinutes(wake) - toMinutes(bedtime))
  const count = minutes / step
  return cycleChoices.includes(count) ? count : defaultCycles
}

export function initialTimes(search) {
  const times = restoreTimes(search)
  if (!isTime(new URLSearchParams(search).get('ts'))) {
    const bedtime = bedtimeFor(times.tw, restoreCycle(search))
    if (bedtime) times.ts = bedtime
  }
  return times
}

export function initialCycles(search) {
  const times = initialTimes(search)
  return cyclesFor(times.ts, times.tw, restoreCycle(search))
}

export function withBedtime(times, cycles = defaultCycles, cycle = defaultCycle) {
  const bedtime = bedtimeFor(times.tw, cycle, cycles)
  return bedtime ? { ...times, ts: bedtime } : { ...times }
}

export function shareQuery(times, cycle = defaultCycle, name = defaultName) {
  const parts = [
    `sleep=${times.sleep}`,
    `wake=${times.wake}`,
    `ts=${times.ts}`,
    `tw=${times.tw}`,
    `cycle=${normalizeCycle(cycle)}`,
  ]
  const passenger = cleanName(name)
  if (passenger !== defaultName) parts.push(`name=${encodeURIComponent(passenger)}`)
  return parts.join('&')
}

// 한국인의 정상 밤잠(수면 중간점 02:30~04:15)은 시차가 아니라 서울(ICN)로 판정한다.
export const seoulBand = { start: 150, end: 255 }

export function matchCity(sleep, wake) {
  const start = toMinutes(sleep)
  const duration = wrap(toMinutes(wake) - start)
  const midpoint = wrap(start + duration / 2)
  const inSeoulBand = midpoint >= seoulBand.start && midpoint <= seoulBand.end
  const offset = inSeoulBand ? 9 : Math.round(9 + (3 - midpoint / 60))
  const city = cities.reduce((closest, candidate) =>
    Math.abs(candidate.offset - offset) < Math.abs(closest.offset - offset) ? candidate : closest
  )
  return { ...city, midpoint: toTime(Math.floor(midpoint)), duration }
}

export function storyFileName(airport = 'ICN') {
  const code = String(airport).toLowerCase().replace(/[^a-z0-9]/g, '')
  return `pandokso-${code || 'icn'}.png`
}

export function isShareCancel(error) {
  return error?.name === 'AbortError'
}

export function signed(value) {
  return value < 0 ? `−${Math.abs(value)}` : `+${value}`
}

export function cityTime(now, offset) {
  return toTime(now.getUTCHours() * 60 + now.getUTCMinutes() + offset * 60)
}

export function returnPlan({ sleep, wake, ts, tw }, now) {
  const start = [toMinutes(sleep), toMinutes(wake)]
  const target = [toMinutes(ts), toMinutes(tw)]
  const advances = start.map((minute, index) => wrap(minute - target[index]))
  const days = Math.ceil(Math.max(...advances) / 60)
  const seoulToday = Math.floor((now.getTime() + 9 * 3_600_000) / dayMs)
  const steps = [
    { label: '오늘', elapsed: 0, sunlight: 20 },
    { label: '중간', elapsed: Math.ceil(days / 2), sunlight: 25 },
    { label: '목표', elapsed: days, sunlight: 30 },
  ].map(({ label, elapsed, sunlight }) => {
    const date = new Date((seoulToday + elapsed) * dayMs)
    const [bedtime, wakeTime] = start.map((minute, index) => {
      const advance = advances[index]
      const daysForTime = Math.ceil(advance / 60)
      const dailyAdvance = daysForTime ? Math.max(45, Math.ceil(advance / daysForTime)) : 0
      const shifted = Math.min(advance, elapsed * dailyAdvance)
      return toTime(minute - shifted)
    })
    return {
      label, sunlight, bedtime, wakeTime,
      date: date.toISOString().slice(0, 10),
      shortDate: `${date.getUTCMonth() + 1}.${date.getUTCDate()} (${'일월화수목금토'[date.getUTCDay()]})`,
      countdown: days === elapsed ? 'D-day' : `D-${days - elapsed}`,
    }
  })
  return { days, steps }
}
