import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  allnighterPlan, allnighterQuery, defaultAllnighter, impairment, recoverySleep, restoreAllnighter,
} from '../src/calculators/allnighter.js'

test('기상부터 마감까지 총 각성 시간을 센다', () => {
  const plan = allnighterPlan(defaultAllnighter)
  assert.equal(plan.total, 1500)
  assert.equal(plan.totalText, '25시간')
  assert.equal(plan.dueLabel, '익일')
  assert.equal(plan.totalText, plan.continuousText)
  assert.equal(plan.rating.level, 'alert')

  const short = allnighterPlan({ rise: '08:00', due: '23:00', dueDay: '0', nap: 'none' })
  assert.equal(short.total, 900)
  assert.equal(short.dueLabel, '오늘')
  assert.equal(short.rating.level, 'safe')
})

test('쪽잠은 연속 각성 시간에서 빼고 판정한다', () => {
  const plan = allnighterPlan({ rise: '08:00', due: '09:00', dueDay: '1', nap: 'cycle' })
  assert.equal(plan.total, 1500)
  assert.equal(plan.continuous, 1410)
  assert.equal(plan.nap.minutes, 90)
  const short = allnighterPlan({ rise: '08:00', due: '09:00', dueDay: '1', nap: 'short' })
  assert.equal(short.continuous, 1480)
})

test('인지 저하는 17시간·24시간 기준 참고 지표로 나뉜다', () => {
  assert.equal(impairment(15).label, '경계')
  assert.equal(impairment(17).label, '≈ 0.05%')
  assert.equal(impairment(19).label, '0.05~0.08%')
  assert.equal(impairment(22).label, '≈ 0.08%')
  assert.equal(impairment(25).label, '≈ 0.10% 이상')
})

test('위험 구간 타임라인은 새벽 3~5시를 포함한다', () => {
  const plan = allnighterPlan(defaultAllnighter)
  const labels = plan.rows.map((row) => row.label)
  assert.deepEqual(labels, ['마지막 기상', '판단 저하 시작', '마의 새벽 3~5시', '마감'])
  assert.equal(plan.rows[1].time, '익일 00:00')
  assert.equal(plan.rows[2].tone, 'alert')
  assert.equal(plan.rows[2].time, '익일 03:00')
  assert.equal(plan.rows[3].time, '익일 09:00')

  const day = allnighterPlan({ rise: '08:00', due: '12:00', dueDay: '0', nap: 'none' })
  assert.deepEqual(day.rows.map((row) => row.label), ['마지막 기상', '마감'])
})

test('마감 뒤 최소 회복 수면은 시간대에 따라 달라진다', () => {
  assert.equal(recoverySleep('09:00').minutes, 90)
  assert.equal(recoverySleep('09:00').end, '10:30')
  assert.equal(recoverySleep('15:00').minutes, 20)
  assert.equal(recoverySleep('15:00').end, '15:20')
  assert.equal(recoverySleep('01:00').minutes, 420)
  assert.equal(recoverySleep('01:00').end, '08:00')
  assert.equal(allnighterPlan(defaultAllnighter).recovery.label, '90분 한 사이클')
})

test('마감이 기상보다 이르면 계산하지 않는다', () => {
  assert.equal(allnighterPlan({ rise: '08:00', due: '07:00', dueDay: '0' }), null)
})

test('밤샘 쿼리는 날짜 구분과 쪽잠을 복원한다', () => {
  const query = allnighterQuery({ rise: '07:30', due: '08:00', dueDay: '1', nap: 'short' })
  assert.equal(query, 'tool=allnighter&rise=07:30&due=08:00&dueDay=1&napLen=short')
  assert.deepEqual(restoreAllnighter('?' + query), { rise: '07:30', due: '08:00', dueDay: '1', nap: 'short' })
  assert.deepEqual(restoreAllnighter('?dueDay=5&napLen=xx'), {
    rise: '08:00', due: '09:00', dueDay: '1', nap: 'none',
  })
})
