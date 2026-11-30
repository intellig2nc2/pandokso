import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cityDiff, defaultTravel, destinationCities, directionPhrase, findCity, kstWindow, quickCities,
  restoreTool, restoreTravel, seoulOffset, travelPlan, travelQuery,
} from '../src/travel.js'

const home = { homeSleep: '00:00', homeWake: '07:30' }

test('여행 도시 목록은 서울(ICN)을 빼고 23개를 남긴다', () => {
  assert.equal(seoulOffset, 9)
  assert.equal(destinationCities.length, 23)
  assert.equal(destinationCities.some((city) => city.airport === 'ICN'), false)
  for (const code of ['LHR', 'CDG', 'JFK', 'BKK', 'NRT']) {
    assert.ok(destinationCities.some((city) => city.airport === code), code)
  }
  assert.deepEqual(quickCities.map((city) => city.airport), ['LHR', 'CDG', 'JFK', 'BKK', 'NRT'])
  assert.equal(findCity('bkk').airport, 'BKK')
  assert.equal(findCity('ICN').airport, defaultTravel.city)
  assert.equal(findCity(undefined).airport, defaultTravel.city)
})

test('서울과의 시차를 시간 단위로 계산한다', () => {
  assert.equal(cityDiff(findCity('LHR')), -9)
  assert.equal(cityDiff(findCity('BKK')), -2)
  assert.equal(cityDiff(findCity('CDG')), -8)
  assert.equal(cityDiff(findCity('JFK')), -14)
  assert.equal(cityDiff(findCity('NRT')), 0)
  assert.equal(cityDiff(findCity('SYD')), 1)
  assert.equal(directionPhrase(-9), '9시간 느려요')
  assert.equal(directionPhrase(-2), '2시간 느려요')
  assert.equal(directionPhrase(0), '시차 없음')
  assert.equal(directionPhrase(5), '5시간 빨라요')
})

test('현지 목표 수면 시간을 한국 시간으로 환산한다', () => {
  assert.deepEqual(kstWindow(findCity('LHR'), '00:00', '07:30'), {
    diff: -9, sleep: '09:00', wake: '16:30', duration: 450,
  })
  assert.deepEqual(kstWindow(findCity('BKK'), '00:00', '07:30'), {
    diff: -2, sleep: '02:00', wake: '09:30', duration: 450,
  })
  assert.deepEqual(kstWindow(findCity('NRT'), '00:00', '07:30'), {
    diff: 0, sleep: '00:00', wake: '07:30', duration: 450,
  })
  assert.deepEqual(kstWindow(findCity('JFK'), '00:00', '07:30'), {
    diff: -14, sleep: '14:00', wake: '21:30', duration: 450,
  })
  assert.equal(kstWindow(findCity('LHR'), '25:00', '07:30'), null)
})

test('출국 전 플랜은 3단계로 하루 45~60분씩 옮긴다', () => {
  const plan = travelPlan({ city: 'LHR', targetSleep: '00:00', targetWake: '07:30', ...home })
  assert.equal(plan.diff, -9)
  assert.equal(plan.sleep, '09:00')
  assert.equal(plan.wake, '16:30')
  assert.equal(plan.delta, 540)
  assert.equal(plan.days, 9)
  assert.equal(plan.step, 60)
  assert.equal(plan.direction, 'delay')
  assert.equal(plan.directionLabel, '미루기')
  assert.equal(plan.directionVerb, '미루')
  assert.equal(plan.shiftText, '9시간')
  assert.equal(plan.dailyText, '하루 1시간씩')
  assert.equal(plan.startBefore, '출국 9일 전부터')
  assert.deepEqual(plan.steps.map(({ label, bedtime, wakeTime, countdown }) => [label, bedtime, wakeTime, countdown]), [
    ['오늘', '00:00', '07:30', 'D-9'],
    ['중간', '05:00', '12:30', 'D-4'],
    ['목표', '09:00', '16:30', 'D-day'],
  ])
  assert.equal(plan.city.airport, 'LHR')
})

test('하루 조정 폭은 45분에서 60분 사이로 유지된다', () => {
  for (const [target, days, step] of [['01:30', 2, 45], ['02:00', 2, 60], ['04:15', 5, 51]]) {
    const plan = travelPlan({ city: 'NRT', targetSleep: target, targetWake: '07:30', ...home })
    assert.equal(plan.days, days, target)
    assert.equal(plan.step, step, target)
  }
  const tiny = travelPlan({ city: 'NRT', targetSleep: '00:20', targetWake: '07:50', ...home })
  assert.equal(tiny.days, 1)
  assert.equal(tiny.step, 20)
  assert.equal(tiny.startBefore, '출국 1일 전부터')
})

test('플랜은 가장 짧은 방향을 고르고 수면 길이를 유지한다', () => {
  const west = travelPlan({ city: 'JFK', targetSleep: '00:00', targetWake: '07:30', ...home })
  assert.equal(west.sleep, '14:00')
  assert.equal(west.delta, -600)
  assert.equal(west.direction, 'advance')
  assert.equal(west.days, 10)
  assert.deepEqual(west.steps.at(-1).bedtime, '14:00')
  assert.equal(west.steps.at(-1).wakeTime, '21:30')

  const wrapped = travelPlan({ city: 'LHR', targetSleep: '11:00', targetWake: '18:30', ...home })
  assert.equal(wrapped.sleep, '20:00')
  assert.equal(wrapped.delta, -240)
  assert.equal(wrapped.directionLabel, '앞당기기')
  assert.equal(wrapped.directionVerb, '앞당기')

  for (const plan of [west, wrapped]) {
    const minutes = plan.steps.map(({ bedtime, wakeTime }) =>
      ((Number(wakeTime.slice(0, 2)) * 60 + Number(wakeTime.slice(3)) - Number(bedtime.slice(0, 2)) * 60 - Number(bedtime.slice(3))) % 1440 + 1440) % 1440
    )
    assert.deepEqual([...new Set(minutes)], [450])
  }
})

test('이미 현지 리듬과 같으면 조정 단계가 없다', () => {
  const plan = travelPlan({ city: 'NRT', targetSleep: '00:00', targetWake: '07:30', ...home })
  assert.equal(plan.delta, 0)
  assert.equal(plan.days, 0)
  assert.deepEqual(plan.steps, [])
  assert.equal(plan.startBefore, '이미 현지 리듬과 같아요')
  assert.equal(plan.shiftText, '')
  assert.equal(plan.directionVerb, '')
  assert.equal(travelPlan({ city: 'LHR', targetSleep: '00:00', targetWake: '00:00', ...home }), null)
  assert.equal(travelPlan({ city: 'LHR', targetSleep: '00:00', targetWake: '07:30', homeSleep: '01:00', homeWake: '01:00' }), null)
})

test('여행 설정은 쿼리로 저장하고 복원한다', () => {
  assert.equal(restoreTool(''), 'body')
  assert.equal(restoreTool('?sleep=00:00'), 'body')
  assert.equal(restoreTool('?tool=travel'), 'travel')
  assert.equal(restoreTool('?tool=trevel'), 'body')

  assert.deepEqual(restoreTravel('?tool=travel&city=BKK&tbed=23:00&twake=07:00&hsleep=01:00&hwake=09:00'), {
    city: 'BKK', targetSleep: '23:00', targetWake: '07:00', homeSleep: '01:00', homeWake: '09:00',
  })
  assert.deepEqual(restoreTravel(''), { ...defaultTravel })
  assert.deepEqual(restoreTravel('?city=ICN&tbed=24:00'), { ...defaultTravel })
  assert.equal(restoreTravel('?city=PAR&tbed=99:99').city, defaultTravel.city)

  const travel = restoreTravel('?city=JFK&tbed=23:00&twake=06:30&hsleep=00:30&hwake=08:00')
  assert.equal(travelQuery(travel), 'tool=travel&city=JFK&tbed=23:00&twake=06:30&hsleep=00:30&hwake=08:00')
  assert.deepEqual(restoreTravel('?' + travelQuery(travel)), travel)
  assert.equal(travelQuery({ ...travel, city: 'XXX', targetSleep: '25:00' }).includes('city=LHR'), true)
})
