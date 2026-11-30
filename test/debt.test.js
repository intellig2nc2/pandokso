import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  debtQuery, defaultDebt, debtGrade, debtHeadline, recoveryPlan, restoreDebt, sleepDebtPlan, weekendCatchCap,
} from '../src/calculators/debt.js'

test('평일 부족분을 합쳐 이번 주 수면 빚을 낸다', () => {
  assert.equal(weekendCatchCap, 2)
  const plan = sleepDebtPlan(defaultDebt)
  assert.equal(plan.debt, 10)
  assert.equal(plan.headline, '지금 뇌가 10시간 대출 중')
  assert.equal(plan.grade.label, '뇌 대출')
  assert.equal(plan.weekNeed, 52.5)
  assert.equal(plan.weekActual, 45.5)
})

test('주말 몰아자기는 하루 2시간까지만 상환된다', () => {
  const plan = sleepDebtPlan({ ideal: 7.5, weekday: 5.5, weekdays: '5', weekend: '11' })
  assert.equal(plan.catchPerDay, 2)
  assert.equal(plan.repayment, 4)
  assert.equal(plan.remaining, 6)

  const short = sleepDebtPlan({ ideal: 7.5, weekday: 7, weekdays: '5', weekend: '6' })
  assert.equal(short.debt, 2.5)
  assert.equal(short.repayment, 0)
  assert.equal(short.remaining, 2.5)
})

test('빚 등급과 문구는 시간 구간으로 나뉜다', () => {
  assert.equal(debtGrade(0).label, '정산 완료')
  assert.equal(debtGrade(3).label, '가벼운 빚')
  assert.equal(debtGrade(7).label, '누적 빚')
  assert.equal(debtGrade(12).label, '뇌 대출')
  assert.equal(debtGrade(20).label, '회복 우선')
  assert.equal(debtHeadline(0), '이번 주 수면은 정산 완료')
  assert.equal(debtHeadline(12), '지금 뇌가 12시간 대출 중')
})

test('복구 플랜은 하루 30~45분씩 나눠 갚는다', () => {
  const plan = sleepDebtPlan(defaultDebt)
  assert.equal(plan.remaining, 7)
  assert.equal(plan.plan.perDay, 45)
  assert.equal(plan.plan.days, 10)
  assert.equal(plan.plan.overflow, 105)
  assert.equal(plan.plan.rows.filter((row) => row.minutes).length, 7)
  assert.match(plan.plan.text, /1시간 45분/)

  const small = recoveryPlan(2)
  assert.equal(small.perDay, 30)
  assert.equal(small.days, 4)
  assert.equal(small.overflow, 0)
  assert.deepEqual(small.rows.map((row) => row.minutes), [30, 30, 30, 30, 0, 0, 0])

  const none = recoveryPlan(0)
  assert.equal(none.days, 0)
  assert.equal(none.rows.length, 0)
})

test('수면 빚 쿼리는 시간·일수를 그대로 복원한다', () => {
  const query = debtQuery({ ideal: '8', weekday: '6', weekdays: '4', weekend: '9.5' })
  assert.equal(query, 'tool=debt&ideal=8&wdAvg=6&wdDays=4&weSleep=9.5')
  assert.deepEqual(restoreDebt('?' + query), { ideal: '8', weekday: '6', weekdays: '4', weekend: '9.5' })
  assert.deepEqual(restoreDebt('?ideal=99&wdDays=0'), {
    ideal: '12', weekday: '5.5', weekdays: '1', weekend: '9',
  })
})
