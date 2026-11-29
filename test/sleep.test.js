import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cityTime, defaultTimes, matchCity, restoreTimes, returnPlan, signed } from '../src/sleep.js'

test('기본 시각은 런던으로 매칭된다', () => {
  const city = matchCity('08:00', '16:00')
  assert.equal(city.airport, 'LHR')
  assert.equal(signed(city.offset), '+0')
  assert.equal(signed(city.offset - 9), '−9')
  assert.equal(cityTime(new Date('2026-11-29T15:05:00Z'), city.offset), '15:05')
})

test('자정을 지나는 수면 구간의 중간점과 지속 시간을 계산한다', () => {
  assert.equal(matchCity('22:00', '06:00').midpoint, '02:00')
  const city = matchCity('23:00', '07:00')
  assert.equal(city.duration, 480)
  assert.equal(city.airport, 'ICN')
  assert.equal(matchCity('21:00', '03:00').midpoint, '00:00')
})

test('시각 쿼리를 항목별로 검증하고 복원한다', () => {
  assert.deepEqual(restoreTimes('?sleep=23:30&wake=07:15&ts=24:00&tw=06%3A45'), {
    sleep: '23:30', wake: '07:15', ts: '00:00', tw: '06:45',
  })
})

test('복귀 플랜은 한국 날짜를 쓰고 원래 시각부터 목표에 도달한다', () => {
  const { days, steps } = returnPlan(defaultTimes, new Date('2026-11-29T15:05:00Z'))
  assert.equal(days, 8)
  assert.deepEqual(steps.map(({ date, bedtime, wakeTime, countdown }) => [date, bedtime, wakeTime, countdown]), [
    ['2026-11-30', '08:00', '16:00', 'D-8'],
    ['2026-12-04', '04:00', '12:00', 'D-4'],
    ['2026-12-08', '00:00', '08:00', 'D-day'],
  ])
  assert.equal(returnPlan({ sleep: '00:20', wake: '08:00', ts: '23:20', tw: '07:30' }, new Date()).days, 1)
  assert.equal(returnPlan({ sleep: '01:01', wake: '09:01', ts: '00:00', tw: '08:00' }, new Date()).steps[1].bedtime, '00:16')
})
