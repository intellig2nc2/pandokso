import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cityTime, cleanName, defaultTimes, initialTimes, isShareCancel, matchCity, normalizeCycle, recommendBedtimes, restoreCycle, restoreName, restoreTimes, returnPlan, shareQuery, signed, storyFileName } from '../src/sleep.js'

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

test('90분 사이클로 목표 기상 기준 추천 취침 3개를 계산한다', () => {
  assert.deepEqual(recommendBedtimes('08:00'), [
    { cycles: 6, minutes: 540, bedtime: '23:00', duration: '9시간' },
    { cycles: 5, minutes: 450, bedtime: '00:30', duration: '7시간 30분' },
    { cycles: 4, minutes: 360, bedtime: '02:00', duration: '6시간' },
  ])
  assert.deepEqual(recommendBedtimes('08:00', '90').map(({ bedtime }) => bedtime), ['23:00', '00:30', '02:00'])
})

test('사용자가 입력한 수면주기를 적용하고 범위를 벗어나면 기본값으로 돌린다', () => {
  assert.deepEqual(recommendBedtimes('07:00', 100).map(({ bedtime, duration }) => [bedtime, duration]), [
    ['21:00', '10시간'], ['22:40', '8시간 20분'], ['00:20', '6시간 40분'],
  ])
  assert.equal(normalizeCycle('75'), 75)
  assert.equal(normalizeCycle('45'), 90)
  assert.equal(normalizeCycle('150'), 90)
  assert.equal(normalizeCycle('abc'), 90)
  assert.equal(restoreCycle('?cycle=75'), 75)
  assert.equal(restoreCycle('?cycle=121'), 90)
  assert.equal(restoreCycle(''), 90)
})

test('탑승자 이름을 정리해서 복원하고 비어 있으면 기본값을 쓴다', () => {
  assert.equal(restoreName('?name=%40moon'), '@moon')
  assert.equal(restoreName('?name='), '당신의 몸')
  assert.equal(restoreName('?name=%20%20'), '당신의 몸')
  assert.equal(restoreName(''), '당신의 몸')
  assert.equal(cleanName('  수박   껍질 '), '수박 껍질')
  assert.equal(cleanName('가'.repeat(30)), '가'.repeat(16))
})

test('목표 취침이 없으면 5사이클 기준으로 시작한다', () => {
  assert.equal(initialTimes('').ts, '00:30')
  assert.equal(initialTimes('?tw=06:00').ts, '22:30')
  assert.equal(initialTimes('?ts=23:30').ts, '23:30')
})

test('스토리 파일명은 공항 코드를 쓰고 공유 취소를 구분한다', () => {
  assert.equal(storyFileName('LHR'), 'sleep-jetlag-lhr.png')
  assert.equal(storyFileName('ICN'), 'sleep-jetlag-icn.png')
  assert.equal(storyFileName(''), 'sleep-jetlag-icn.png')
  assert.equal(isShareCancel({ name: 'AbortError' }), true)
  assert.equal(isShareCancel(new DOMException('denied', 'NotAllowedError')), false)
  assert.equal(isShareCancel(undefined), false)
})

test('공유 쿼리는 이름·주기를 담고 그대로 복원된다', () => {
  const times = { sleep: '23:00', wake: '07:00', ts: '00:30', tw: '08:00' }
  const query = shareQuery(times, 75, '@moon')
  assert.equal(query, 'sleep=23:00&wake=07:00&ts=00:30&tw=08:00&cycle=75&name=%40moon')
  assert.deepEqual(restoreTimes('?' + query), times)
  assert.equal(restoreCycle('?' + query), 75)
  assert.equal(restoreName('?' + query), '@moon')
  assert.equal(shareQuery(defaultTimes), 'sleep=08:00&wake=16:00&ts=00:00&tw=08:00&cycle=90')
})
