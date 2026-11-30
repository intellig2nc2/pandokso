import React from 'react'
import { shiftPlan } from '../calculators/shift.js'
import { NumberField, TimeField } from '../ui/fields.jsx'
import { Readout, RowList } from '../ui/Readout.jsx'
import { StoryFrame } from '../ui/StoryFrame.jsx'

export function Inputs({ params, onChange, onBlur }) {
  return (
    <section className="input-panel" aria-labelledby="shift-input-title">
      <h2 id="shift-input-title">야간 근무 시간</h2>
      <div className="time-grid">
        <TimeField name="start" label="근무 시작" value={params.start} onChange={onChange} />
        <TimeField name="end" label="근무 종료" value={params.end} onChange={onChange} />
      </div>
      <div className="time-grid">
        <NumberField name="nights" label="연속 야간" value={params.nights} min={1} max={14} step={1} unit="일" onChange={onChange} onBlur={onBlur} />
        <NumberField name="commute" label="편도 통근" value={params.commute} min={0} max={180} step={5} unit="분" onChange={onChange} onBlur={onBlur} />
      </div>
    </section>
  )
}

function loadVerdict(plan) {
  const label = plan.load === 'alert' ? '누적 주의' : plan.load === 'warn' ? '적응 중' : '가벼움'
  return { level: plan.load, label, text: plan.loadText }
}

export function Result({ params }) {
  const plan = shiftPlan(params)
  if (!plan.valid) {
    return <p className="empty-ticket" role="status">근무 시작과 종료 시각이 달라야 계산할 수 있어요.</p>
  }
  return (
    <Readout
      tag="교대·야간 적응" badge="NIGHT"
      kicker="추천 낮 수면 골든 블록"
      value={plan.golden} range
      valueNote={`퇴근 ${plan.end} + 통근 ${plan.commute}분 → 귀가 ${plan.home}`}
      sub={`퇴근 30분 뒤 눕고 ${plan.mainSleepText} 블록 · 출근 전 90분 보충`}
      rows={[
        { label: '근무 시간', value: `${plan.start}~${plan.end} · ${plan.lengthText}` },
        { label: '연속 야간', value: `${plan.nights}일` },
        { label: '출근 전 보충', value: `${plan.preNapStart}~${plan.preNapEnd}` },
        { label: '복귀 예상', value: `약 ${plan.adaptationDays}일` },
      ]}
      verdict={loadVerdict(plan)}
      stamp={{ label: 'NIGHT', value: '07' }}
    />
  )
}

export function Plan({ params }) {
  const plan = shiftPlan(params)
  if (!plan.valid) return null
  return (
    <>
      <section className="plan" aria-labelledby="shift-light-title">
        <div className="plan-head">
          <div className="plan-mark" aria-hidden="true">☀</div>
          <div>
            <h2 id="shift-light-title">출퇴근 빛 관리</h2>
            <p>빛이 리듬을 정합니다 · {plan.nights}일 연속 야간</p>
          </div>
        </div>
        <RowList rows={plan.light.map((row) => ({
          key: row.key, when: row.value, label: row.label, text: ` ${row.text}`,
        }))} />
        <p className="plan-note">
          하루 7시간 30분을 낮 수면 {plan.mainSleepText} + 출근 전 90분으로 나눈 시간표예요. 낮잠은 빛과 소음 때문에 짧아지기 쉬워서 나눠 자는 편이 좋습니다.
        </p>
      </section>
      <section className="plan" aria-labelledby="shift-back-title">
        <div className="plan-head">
          <div className="plan-mark" aria-hidden="true">⇄</div>
          <div>
            <h2 id="shift-back-title">마지막 야간 후 복귀</h2>
            <p>일반 리듬으로 돌아오는 약 {plan.adaptationDays}일</p>
          </div>
        </div>
        <RowList rows={plan.recovery.map((row) => ({
          key: row.key, when: row.time, label: row.label, text: ` ${row.text}`,
        }))} />
      </section>
    </>
  )
}

export function Story({ params, meta }) {
  const plan = shiftPlan(params)
  if (!plan.valid) return null
  return (
    <StoryFrame
      meta={meta}
      kicker="추천 낮 수면 골든 블록"
      value={plan.golden} range
      sub={`${plan.start}~${plan.end} 근무 · 통근 ${plan.commute}분`}
      rows={[
        { label: '귀가', value: plan.home },
        { label: '출근 전 보충', value: '90분' },
        { label: '연속 야간', value: `${plan.nights}일` },
        { label: '복귀 예상', value: `약 ${plan.adaptationDays}일` },
      ]}
      foot="퇴근 30분 뒤 취침 기준 · 생활 계산기"
    />
  )
}
