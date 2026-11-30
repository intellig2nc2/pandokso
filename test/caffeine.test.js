import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  caffeineHalfLife, caffeinePlan, caffeineQuery, caffeineVerdict, cutoffHours, defaultCaffeine,
  doseOf, drinks, formatMg, residualAt, restoreCaffeine,
} from '../src/calculators/caffeine.js'

test('카페인 잔류량은 반감기 5시간으로 줄어든다', () => {
  assert.equal(caffeineHalfLife, 5)
  assert.equal(residualAt(150, 0), 150)
  assert.equal(residualAt(150, 300), 75)
  assert.equal(residualAt(150, 600), 37.5)
  assert.equal(Math.round(residualAt(200, 180)), Math.round(200 * 0.5 ** 0.6))
})

test('음료와 잔 수로 섭취량을 계산한다', () => {
  assert.equal(doseOf({ drink: 'americano', cups: 1 }), 150)
  assert.equal(doseOf({ drink: 'americano', cups: 2 }), 300)
  assert.equal(doseOf({ drink: 'coldbrew', cups: 1 }), 200)
  assert.equal(doseOf({ drink: 'espresso', cups: 3 }), 225)
  assert.equal(doseOf({ drink: '없는음료', cups: 1 }), drinks[0].mg)
  assert.equal(doseOf({ drink: 'tea', cups: '9' }), 45 * 6)
})

test('마지노선 시각은 취침 시 잔류 기준을 넘지 않는 마지막 섭취 시각이다', () => {
  assert.equal(Math.round(cutoffHours(150, 50) * 100) / 100, 7.92)
  assert.equal(Math.round(cutoffHours(150, 25) * 100) / 100, 12.92)
  assert.equal(cutoffHours(40, 50), 0)
  assert.equal(cutoffHours(50, 50), 0)

  const plan = caffeinePlan(defaultCaffeine)
  assert.equal(plan.dose, 150)
  assert.equal(plan.elapsed, 540)
  assert.equal(plan.cutoff, '16:00')
  assert.equal(plan.otherCutoff, '11:00')
  assert.equal(plan.cutoff50, '16:00')
  assert.equal(plan.cutoff25, '11:00')
  assert.equal(plan.residualText, '43mg')
  assert.equal(plan.verdict.level, 'warn')
  assert.equal(plan.overLimit, false)
  const clean = caffeinePlan({ bed: '00:00', drink: 'americano', cups: 1, last: '15:00', limit: '25' })
  assert.equal(clean.cutoff, clean.cutoff25)
  assert.equal(clean.cutoff25, '11:00')
  assert.equal(clean.cutoff50, '16:00')
})

test('늦게 마시면 취침 시 잔류량이 기준을 넘는다', () => {
  const late = caffeinePlan({ bed: '00:00', drink: 'coldbrew', cups: 2, last: '21:00', limit: '50' })
  assert.equal(late.dose, 400)
  assert.equal(late.elapsed, 180)
  assert.equal(late.residual, 400 * 0.5 ** 0.6)
  assert.equal(late.verdict.level, 'alert')
  assert.equal(late.overLimit, true)
  assert.equal(late.cutoff, '09:00')
})

test('판정은 잔류량 구간으로 나뉜다', () => {
  assert.equal(caffeineVerdict(10).label, '안전')
  assert.equal(caffeineVerdict(25).label, '안전')
  assert.equal(caffeineVerdict(26).label, '주의')
  assert.equal(caffeineVerdict(50).label, '주의')
  assert.equal(caffeineVerdict(51).label, '각성')
  assert.equal(caffeineVerdict(120).label, '강한 각성')
  assert.equal(formatMg(43.07), '43mg')
  assert.equal(formatMg(4.24), '4.2mg')
  assert.equal(formatMg(0.4), '1mg 미만')
})

test('소진 타임라인은 섭취·반감기·취침 시점을 시간순으로 담는다', () => {
  const plan = caffeinePlan(defaultCaffeine)
  assert.deepEqual(plan.timeline.map((row) => row.clock), ['15:00', '20:00', '00:00', '01:00', '06:00', '11:00'])
  assert.deepEqual(plan.timeline.map((row) => row.label), ['섭취', '5시간 후', '취침', '10시간 후', '15시간 후', '20시간 후'])
  assert.equal(plan.timeline.find((row) => row.isBedtime).mgText, '43mg')
  assert.equal(plan.timeline[0].nextDay, false)
  assert.equal(plan.timeline[2].nextDay, true)
  assert.deepEqual(plan.timeline.map((row) => row.tone), ['alert', 'alert', 'warn', 'warn', 'safe', 'safe'])
})

test('카페인 쿼리는 입력값을 그대로 복원한다', () => {
  const query = caffeineQuery({ bed: '23:30', drink: 'coldbrew', cups: '2', last: '16:40', limit: '25' })
  assert.equal(query, 'tool=caffeine&cfBed=23:30&cfDrink=coldbrew&cfCups=2&cfLast=16:40&cfLimit=25')
  assert.deepEqual(restoreCaffeine('?' + query), {
    bed: '23:30', drink: 'coldbrew', cups: '2', last: '16:40', limit: '25',
  })
  assert.deepEqual(restoreCaffeine(''), defaultCaffeine)
  assert.deepEqual(restoreCaffeine('?cfBed=25:00&cfCups=99&cfLimit=3'), {
    bed: '00:00', drink: 'americano', cups: '6', last: '15:00', limit: '50',
  })
})
