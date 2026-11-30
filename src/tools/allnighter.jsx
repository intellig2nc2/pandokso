import React from 'react'
import { allnighterPlan, napOptions } from '../calculators/allnighter.js'
import { ChoiceRow, TimeField } from '../ui/fields.jsx'
import { Readout, RowList } from '../ui/Readout.jsx'
import { StoryFrame } from '../ui/StoryFrame.jsx'

export function Inputs({ params, onChange, onPick }) {
  return (
    <section className="input-panel" aria-labelledby="al-input-title">
      <h2 id="al-input-title">얼마나 버텨야 하나요?</h2>
      <div className="time-grid">
        <TimeField name="rise" label="마지막 기상" value={params.rise} onChange={onChange} />
        <TimeField name="due" label="마감 시각" value={params.due} onChange={onChange} />
      </div>
      <ChoiceRow
        label="마감 날짜"
        options={[{ id: '0', label: '오늘' }, { id: '1', label: '익일' }]}
        value={params.dueDay} onPick={(value) => onPick('dueDay', value)} columns={2} ariaLabel="마감 날짜"
      />
      <ChoiceRow
        label="중간 쪽잠"
        options={napOptions.map((option) => ({ id: option.id, label: option.label }))}
        value={params.nap} onPick={(value) => onPick('nap', value)} columns={3} ariaLabel="쪽잠 여부"
      />
    </section>
  )
}

export function Result({ params }) {
  const plan = allnighterPlan(params)
  if (!plan) {
    return <p className="empty-ticket" role="status">마감 시각이 마지막 기상보다 늦어야 계산할 수 있어요.</p>
  }
  return (
    <Readout
      tag="밤샘 생존 계산기" badge="AWAKE"
      kicker="총 각성 시간"
      value={plan.totalText}
      valueNote={`기상 ${plan.rise} → ${plan.dueLabel} ${plan.due}`}
      sub={`인지 저하 ${plan.rating.label}`}
      rows={[
        { label: '쪽잠', value: plan.nap.label },
        { label: '연속 각성', value: plan.continuousText },
        { label: '위험 구간', value: '새벽 3~5시' },
        { label: '판정', value: plan.rating.label, tone: plan.rating.level },
      ]}
      verdict={plan.rating}
      stamp={{ label: 'AWAKE', value: '06' }}
    />
  )
}

export function Plan({ params }) {
  const plan = allnighterPlan(params)
  if (!plan) return null
  return (
    <section className="plan" aria-labelledby="al-plan-title">
      <div className="plan-head">
        <div className="plan-mark" aria-hidden="true">◉</div>
        <div>
          <h2 id="al-plan-title">위험 구간 타임라인</h2>
          <p>{plan.rise} 기상 · {plan.totalText} 각성</p>
        </div>
      </div>
      <RowList rows={plan.rows.map((row) => ({
        key: row.key,
        when: row.time,
        label: row.label,
        text: ` ${row.note}`,
        tone: row.tone,
      }))} />
      <div className="recovery-block">
        <p className="field-label">일정 끝난 뒤 최소 회복 수면</p>
        <p className="recovery-time">{plan.recovery.start} → {plan.recovery.end}</p>
        <p className="recovery-label">{plan.recovery.label}</p>
        <p className="recovery-text">{plan.recovery.text}</p>
      </div>
      <p className="plan-note">
        17시간 각성 ≈ 혈중알코올 0.05%, 24시간 ≈ 0.10% 수준이라는 소규모 연구를 참고 지표로만 썼어요.
        개인차가 크고, 운전·기계 조작은 어떤 경우에도 피하세요.
      </p>
    </section>
  )
}

export function Story({ params, meta }) {
  const plan = allnighterPlan(params)
  if (!plan) return null
  return (
    <StoryFrame
      meta={meta}
      kicker="총 각성 시간"
      value={plan.totalText}
      sub={`기상 ${plan.rise} → ${plan.dueLabel} ${plan.due} · 쪽잠 ${plan.nap.label}`}
      rows={[
        { label: '인지 저하', value: plan.rating.label },
        { label: '연속 각성', value: plan.continuousText },
        { label: '위험 구간', value: '새벽 3~5시' },
        { label: '회복 수면', value: plan.recovery.label },
      ]}
      foot="17시간 ≈ 알코올 0.05% 참고 지표 · 생활 계산기"
    />
  )
}
