import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bedtimeFor, cityTime, cleanName, cycleChoices, cyclesFor, defaultTimes, initialCycles, initialTimes, isShareCancel, matchCity, normalizeCycle, recommendBedtimes, restoreCycle, restoreName, restoreTimes, returnPlan, seoulBand, shareQuery, signed, storyFileName, withBedtime } from '../src/sleep.js'
import { fareData, fareDate, fareFor, formatFare } from '../src/fares.js'

test('한국인의 밤잠(중간점 02:30~04:15)은 서울로 판정한다', () => {
  assert.equal(seoulBand.start, 150)
  assert.equal(seoulBand.end, 255)
  for (const [sleep, wake] of [
    ['00:00', '07:30'], ['00:00', '08:00'], ['23:00', '07:00'],
    ['23:30', '06:30'], ['01:00', '07:00'], ['22:30', '06:30'],
  ]) {
    const city = matchCity(sleep, wake)
    assert.equal(city.airport, 'ICN', `${sleep}~${wake}`)
    assert.equal(city.korean, '서울')
    assert.equal(city.offset, 9)
  }
  assert.equal(matchCity('00:00', '07:30').midpoint, '03:45')
  assert.equal(matchCity('00:00', '08:00').midpoint, '04:00')
  assert.equal(matchCity('23:00', '07:00').midpoint, '03:00')
})

test('밤잠 범위를 벗어난 중간점은 기존 03:00 기준으로 이어진다', () => {
  for (const [sleep, wake] of [['08:00', '16:00'], ['07:00', '17:00'], ['09:00', '15:00'], ['06:00', '18:00']]) {
    const city = matchCity(sleep, wake)
    assert.equal(city.airport, 'LHR', `${sleep}~${wake}`)
    assert.equal(city.offset, 0)
    assert.equal(signed(city.offset - 9), '−9')
  }
  assert.equal(matchCity('04:00', '12:00').airport, 'DXB')
  assert.equal(matchCity('05:00', '13:00').airport, 'IST')
  assert.equal(matchCity('12:00', '20:00').airport, 'SJU')
  assert.equal(matchCity('20:00', '04:00').airport, 'NAN')
})

test('항공권 시세는 24개 도시를 모두 덮고 만 원 단위로 표기한다', () => {
  assert.equal(fareData.currency, 'KRW')
  assert.equal(fareData.updatedAt, '2026-11-30')
  assert.equal(fareDate(), '2026.11.30')
  assert.equal(fareDate('2026-12-07'), '2026.12.07')
  assert.equal(Object.keys(fareData.fares).length, 24)
  for (const airport of ['PPG', 'HNL', 'ANC', 'LAX', 'DEN', 'ORD', 'JFK', 'SJU', 'EZE', 'PDL', 'LHR', 'CDG', 'ATH', 'IST', 'DXB', 'KHI', 'DAC', 'BKK', 'SIN', 'ICN', 'NRT', 'SYD', 'NAN', 'CXI']) {
    assert.equal(typeof fareData.fares[airport], 'number', airport)
  }
  assert.equal(formatFare(1280000), '128만 원')
  assert.equal(formatFare(450000), '45만 원')
  assert.equal(formatFare(890000), '89만 원')
  assert.equal(formatFare(0), '')
  assert.deepEqual(fareFor('LHR'), { amount: 1280000, text: '128만 원', note: 'ICN 왕복 평균 · 2026.11.30 기준' })
  assert.equal(fareFor('bkk').text, '45만 원')
  assert.equal(fareFor('ICN'), null)
  assert.equal(fareFor('XXX'), null)
  assert.equal(fareFor(undefined), null)
  assert.equal(matchCity('08:00', '16:00').airport === 'ICN', false)
  assert.ok(fareFor(matchCity('08:00', '16:00').airport)?.text.endsWith('만 원'))
})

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

test('목표 기상만 있으면 저장된 수면주기로 취침 시각을 계산한다', () => {
  assert.equal(initialTimes('?tw=07:00&cycle=100').ts, '22:40')
  assert.equal(initialTimes('?tw=07:00&cycle=75').ts, '00:45')
  assert.equal(initialTimes('?tw=07:00&ts=22:00&cycle=100').ts, '22:00')
})

test('목표 기상과 주기·사이클 수로 취침 시각을 정한다', () => {
  assert.deepEqual(cycleChoices, [6, 5, 4])
  assert.equal(bedtimeFor('07:00', 90, 6), '22:00')
  assert.equal(bedtimeFor('07:00', 90, 5), '23:30')
  assert.equal(bedtimeFor('07:00', 90, 4), '01:00')
  assert.equal(bedtimeFor('07:00', 100, 5), '22:40')
  assert.equal(bedtimeFor('07:00', '100', '5'), '22:40')
  assert.equal(bedtimeFor('00:30', 90, 5), '17:00')
  assert.equal(bedtimeFor('07:00', 200, 6), '22:00')
  assert.equal(bedtimeFor('07:00', 90, 9), '23:30')
  assert.equal(bedtimeFor('24:00', 90, 5), null)
  assert.equal(bedtimeFor(undefined, 90, 5), null)
})

test('저장된 취침 시각에서 선택된 사이클 수를 되뚨린다', () => {
  assert.equal(cyclesFor('22:00', '07:00', 90), 6)
  assert.equal(cyclesFor('23:30', '07:00', 90), 5)
  assert.equal(cyclesFor('01:00', '07:00', 90), 4)
  assert.equal(cyclesFor('22:40', '07:00', 100), 5)
  assert.equal(cyclesFor('23:00', '07:00', 90), 5)
  assert.equal(cyclesFor('00:30', '', 90), 5)
  assert.equal(initialCycles(''), 5)
  assert.equal(initialCycles('?tw=07:00'), 5)
  assert.equal(initialCycles('?tw=07:00&ts=22:00'), 6)
  assert.equal(initialCycles('?tw=07:00&ts=01:00&cycle=90'), 4)
  assert.equal(initialCycles('?tw=07:00&ts=22:40&cycle=100'), 5)
})

test('목표 기상이나 주기가 바뀌면 고른 사이클로 취침을 다시 계산한다', () => {
  const times = { sleep: '08:00', wake: '16:00', ts: '01:00', tw: '07:00' }
  assert.equal(withBedtime(times, 6, 90).ts, '22:00')
  assert.equal(withBedtime(times, 4, 90).ts, '01:00')
  assert.equal(withBedtime({ ...times, tw: '06:30' }, 6, 90).ts, '21:30')
  assert.equal(withBedtime({ ...times, tw: '06:30' }, 5, 100).ts, '22:10')
  assert.equal(withBedtime(times, 6, 90).sleep, '08:00')
  assert.equal(withBedtime(times, 6, 90).tw, '07:00')
})

test('스토리 파일명은 공항 코드를 쓰고 공유 취소를 구분한다', () => {
  assert.equal(storyFileName('LHR'), 'pandokso-lhr.png')
  assert.equal(storyFileName('ICN'), 'pandokso-icn.png')
  assert.equal(storyFileName(''), 'pandokso-icn.png')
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

test('공유 링크는 자동 계산된 취침을 닮고 사이클도 되살렸다', () => {
  const times = withBedtime({ sleep: '23:00', wake: '07:00', ts: '00:00', tw: '07:00' }, 6, 90)
  const query = shareQuery(times, 90, '@moon')
  assert.equal(query, 'sleep=23:00&wake=07:00&ts=22:00&tw=07:00&cycle=90&name=%40moon')
  assert.deepEqual(restoreTimes('?' + query), times)
  assert.equal(initialCycles('?' + query), 6)
  assert.equal(initialTimes('?' + query).ts, '22:00')
})
