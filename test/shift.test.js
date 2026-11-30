import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  defaultShift, restoreShift, shiftPlan, shiftQuery,
} from '../src/calculators/shift.js'

test('퇴근·통근 뒤 낮 수면 골든 블록을 만든다', () => {
  const plan = shiftPlan(defaultShift)
  assert.equal(plan.length, 480)
  assert.equal(plan.lengthText, '8시간')
  assert.equal(plan.home, '06:30')
  assert.equal(plan.bed, '07:00')
  assert.equal(plan.wake, '13:00')
  assert.equal(plan.golden, '07:00 → 13:00')
  assert.equal(plan.mainSleepText, '6시간')
  assert.equal(plan.preNapStart, '19:00')
  assert.equal(plan.preNapEnd, '20:30')
  assert.equal(plan.awakeBeforeShift, '9시간')
  assert.equal(plan.adaptationDays, 3)
  assert.equal(plan.load, 'warn')
})

test('통근 시간과 종료 시각이 바뀌면 골든 블록도 따라 움직인다', () => {
  const plan = shiftPlan({ start: '23:00', end: '07:00', nights: '2', commute: '60' })
  assert.equal(plan.home, '08:00')
  assert.equal(plan.bed, '08:30')
  assert.equal(plan.wake, '14:30')
  assert.equal(plan.preNapStart, '19:30')
  assert.equal(plan.preNapEnd, '21:00')
  assert.equal(plan.load, 'safe')
  assert.equal(plan.adaptationDays, 2)
})

test('연속 야간 일수가 길수록 부담과 복귀 기간이 커진다', () => {
  assert.equal(shiftPlan({ start: '22:00', end: '06:00', nights: '1', commute: '20' }).load, 'safe')
  assert.equal(shiftPlan({ start: '22:00', end: '06:00', nights: '4', commute: '20' }).load, 'warn')
  const long = shiftPlan({ start: '22:00', end: '06:00', nights: '9', commute: '20' })
  assert.equal(long.load, 'alert')
  assert.equal(long.adaptationDays, 4)
})

test('빛 관리와 복귀 일정은 입력 시각을 반영한다', () => {
  const plan = shiftPlan({ start: '21:00', end: '05:30', nights: '3', commute: '15' })
  assert.equal(plan.light.length, 4)
  assert.equal(plan.light[0].value, '05:30~05:45')
  assert.equal(plan.recovery[0].time, '05:30')
  assert.equal(plan.recovery[1].time, '06:15~09:15')
  assert.match(plan.recovery[4].text, /3일/)
})

test('근무 시작과 종료가 같으면 계산 불가로 표시한다', () => {
  assert.equal(shiftPlan({ start: '22:00', end: '22:00', commute: '30' }).valid, false)
})

test('교대 근무 쿼리는 입력값을 그대로 복원한다', () => {
  const query = shiftQuery({ start: '21:30', end: '06:30', nights: '4', commute: '45' })
  assert.equal(query, 'tool=shift&shiftStart=21:30&shiftEnd=06:30&nights=4&commute=45')
  assert.deepEqual(restoreShift('?' + query), { start: '21:30', end: '06:30', nights: '4', commute: '45' })
  assert.deepEqual(restoreShift('?nights=40&commute=-5'), {
    start: '22:00', end: '06:00', nights: '14', commute: '0',
  })
})
