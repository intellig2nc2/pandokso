import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  fallAsleepMinutes, inertiaRisk, napModes, napPlan, napQuery, restoreNap,
} from '../src/calculators/nap.js'

test('입면 5분을 더해 기상 알람을 계산한다', () => {
  assert.equal(fallAsleepMinutes, 5)
  const power = napPlan({ start: '14:00', bed: '00:00', mode: 'power' })
  assert.equal(power.total, 25)
  assert.equal(power.wake, '14:25')
  assert.equal(power.wakeBare, '14:20')
  assert.equal(power.mode.name, '20분 파워냅')
  assert.equal(power.untilBed, 575)
  assert.equal(power.risk.label, '낮음')

  const cycle = napPlan({ start: '14:00', bed: '00:00', mode: 'cycle' })
  assert.equal(cycle.total, 95)
  assert.equal(cycle.wake, '15:35')
  assert.equal(cycle.stageText, '입면 → 얕은 잠 → 깊은 잠 → REM')
  assert.equal(cycle.stages.reduce((sum, stage) => sum + stage.minutes, 0), cycle.mode.minutes)
})

test('자정을 넘기는 낮잠도 기상 시각을 맞게 돌린다', () => {
  const plan = napPlan({ start: '23:40', bed: '07:00', mode: 'cycle' })
  assert.equal(plan.wake, '01:15')
  assert.equal(plan.wakeBare, '01:10')
})

test('수면 관성 위험도는 잠든 시간 구간으로 판정한다', () => {
  assert.equal(inertiaRisk(20).level, 'safe')
  assert.equal(inertiaRisk(30).level, 'safe')
  assert.equal(inertiaRisk(45).level, 'alert')
  assert.equal(inertiaRisk(75).level, 'warn')
  assert.equal(inertiaRisk(95).level, 'safe')
})

test('15시 이후나 취침 7시간 이내 낮잠은 경고한다', () => {
  const lateStart = napPlan({ start: '16:00', bed: '00:00', mode: 'power' })
  assert.ok(lateStart.warnings.some((row) => row.label === '늦은 낮잠'))

  const closeToBed = napPlan({ start: '20:00', bed: '00:00', mode: 'power' })
  assert.ok(closeToBed.warnings.some((row) => row.label === '취침 임박' && row.level === 'alert'))

  const calm = napPlan({ start: '13:00', bed: '23:30', mode: 'power' })
  assert.deepEqual(calm.warnings.map((row) => row.label), ['무난'])
})

test('낮잠 모드는 두 가지만 허용하고 쿼리로 복원한다', () => {
  assert.deepEqual(napModes.map((mode) => mode.id), ['power', 'cycle'])
  const query = napQuery({ start: '13:30', bed: '23:00', mode: 'cycle' })
  assert.equal(query, 'tool=nap&napStart=13:30&napBed=23:00&napMode=cycle')
  assert.deepEqual(restoreNap('?' + query), { start: '13:30', bed: '23:00', mode: 'cycle' })
  assert.deepEqual(restoreNap('?napMode=weird&napStart=99:99'), { start: '14:00', bed: '00:00', mode: 'power' })
})
