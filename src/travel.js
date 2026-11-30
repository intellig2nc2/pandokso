import { cities, isTime } from './sleep.js'

const day = 24 * 60

export const seoulOffset = 9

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

// 가장 짧은 방향의 시각 차이(-12시간 초과 ~ +12시간 이하).
function shortest(minute) {
  const value = wrap(minute)
  return value > day / 2 ? value - day : value
}

export const destinationCities = cities.filter((city) => city.airport !== 'ICN')

export const defaultTravel = {
  city: 'LHR',
  targetSleep: '00:00',
  targetWake: '07:30',
  homeSleep: '00:00',
  homeWake: '07:30',
}

export const quickCities = ['LHR', 'CDG', 'JFK', 'BKK', 'NRT'].map((airport) =>
  destinationCities.find((city) => city.airport === airport)
)

export const travelStepMin = 45
export const travelStepMax = 60

export function findCity(airport) {
  const code = String(airport ?? '').toUpperCase()
  return destinationCities.find((city) => city.airport === code) ?? destinationCities.find((city) => city.airport === defaultTravel.city)
}

export function cityDiff(city) {
  return city.offset - seoulOffset
}

export function directionPhrase(diff) {
  if (diff === 0) return '시차 없음'
  return diff < 0 ? `${Math.abs(diff)}시간 느려요` : `${diff}시간 빨라요`
}

// 현지 목표 취침·기상 시각을 한국 시간(KST)으로 환산한다.
export function kstWindow(city, targetSleep, targetWake) {
  const diff = cityDiff(city)
  if (!isTime(targetSleep) || !isTime(targetWake)) return null
  const duration = wrap(toMinutes(targetWake) - toMinutes(targetSleep))
  return {
    diff,
    sleep: toTime(toMinutes(targetSleep) - diff * 60),
    wake: toTime(toMinutes(targetWake) - diff * 60),
    duration,
  }
}

function shiftLabel(minutes) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest}분`
  return rest ? `${hours}시간 ${rest}분` : `${hours}시간`
}

// 현재 한국 수면 리듬에서 목표 KST 수면 구간까지 가장 짧은 방향으로 옮기는 플랜.
export function travelPlan({ city, targetSleep, targetWake, homeSleep, homeWake }) {
  const destination = typeof city === 'string' ? findCity(city) : city
  const window = kstWindow(destination, targetSleep, targetWake)
  if (!window || !isTime(homeSleep) || !isTime(homeWake)) return null
  const homeDuration = wrap(toMinutes(homeWake) - toMinutes(homeSleep))
  if (homeDuration === 0 || window.duration === 0) return null

  // 취침 시각을 기준으로 가장 짧은 방향의 이동량을 구한다.
  const delta = Math.round(shortest(toMinutes(window.sleep) - toMinutes(homeSleep)))
  const size = Math.abs(delta)
  const days = size ? Math.max(1, Math.ceil(size / travelStepMax)) : 0
  const step = days ? Math.max(1, Math.round(size / days)) : 0
  const direction = delta > 0 ? 'delay' : delta < 0 ? 'advance' : 'none'
  const directionLabel = direction === 'delay' ? '미루기' : direction === 'advance' ? '앞당기기' : '그대로'
  const directionVerb = direction === 'delay' ? '미루' : direction === 'advance' ? '앞당기' : ''

  const steps = days
    ? [
      { label: '오늘', elapsed: 0 },
      { label: '중간', elapsed: Math.ceil(days / 2) },
      { label: '목표', elapsed: days },
    ].map(({ label, elapsed }) => {
      const moved = Math.min(size, elapsed * step) * Math.sign(delta || 1)
      return {
        label,
        elapsed,
        bedtime: toTime(toMinutes(homeSleep) + moved),
        wakeTime: toTime(toMinutes(homeWake) + moved),
        countdown: days === elapsed ? 'D-day' : `D-${days - elapsed}`,
      }
    })
    : []

  return {
    city: destination,
    ...window,
    homeSleep,
    homeWake,
    homeDuration,
    delta,
    size,
    days,
    step,
    direction,
    directionLabel,
    directionVerb,
    shiftText: size ? shiftLabel(size) : '',
    dailyText: step ? `하루 ${shiftLabel(step)}씩` : '',
    startBefore: days ? `출국 ${days}일 전부터` : '이미 현지 리듬과 같아요',
    steps,
  }
}

export function restoreTool(search) {
  return new URLSearchParams(search).get('tool') === 'travel' ? 'travel' : 'body'
}

export function restoreTravel(search) {
  const query = new URLSearchParams(search)
  const city = findCity(query.get('city'))
  const pick = (key, fallback) => {
    const value = query.get(key)
    return isTime(value) ? value : fallback
  }
  return {
    city: city.airport,
    targetSleep: pick('tbed', defaultTravel.targetSleep),
    targetWake: pick('twake', defaultTravel.targetWake),
    homeSleep: pick('hsleep', defaultTravel.homeSleep),
    homeWake: pick('hwake', defaultTravel.homeWake),
  }
}

export function travelQuery(travel) {
  const city = findCity(travel.city)
  const time = (value, fallback) => (isTime(value) ? value : fallback)
  return [
    'tool=travel',
    `city=${city.airport}`,
    `tbed=${time(travel.targetSleep, defaultTravel.targetSleep)}`,
    `twake=${time(travel.targetWake, defaultTravel.targetWake)}`,
    `hsleep=${time(travel.homeSleep, defaultTravel.homeSleep)}`,
    `hwake=${time(travel.homeWake, defaultTravel.homeWake)}`,
  ].join('&')
}
