import React from 'react'
import { napModes, napPlan } from '../calculators/nap.js'
import { describeMinutes } from '../calculators/time.js'
import { ChoiceRow, TimeField } from '../ui/fields.jsx'
import { Readout, RowList } from '../ui/Readout.jsx'
import { StoryFrame } from '../ui/StoryFrame.jsx'

export function Inputs({ params, onChange, onPick }) {
  return (
    <section className="input-panel" aria-labelledby="nap-input-title">
      <h2 id="nap-input-title">언제 잘 건가요?</h2>
      <div className="time-grid">
        <TimeField name="start" label="낮잠 시작" value={params.start} onChange={onChange} />
        <TimeField name="bed" label="오늘 밤 취침" value={params.bed} onChange={onChange} />
      </div>
      <ChoiceRow
        label="낮잠 모드"
        options={napModes.map((mode) => ({ id: mode.id, label: mode.name, note: mode.note }))}
        value={params.mode} onPick={(value) => onPick('mode', value)} columns={2} ariaLabel="낮잠 모드"
      />
    </section>
  )
}

export function Result({ params }) {
  const plan = napPlan(params)
  return (
    <Readout
      tag="낮잠 골든타임" badge="NAP"
      kicker="추천 기상 시각 · 입면 5분 포함"
      value={plan.wake}
      valueNote={`${plan.start}에 눕고 ${describeMinutes(plan.total)} 뒤 · 실제 수면 ${describeMinutes(plan.mode.minutes)}`}
      sub={`${plan.mode.name} · ${plan.stageText}`}
      rows={[
        { label: '입면 여유', value: '5분 포함' },
        { label: '여유 없이 기상', value: plan.wakeBare },
        { label: '밤 취침까지', value: describeMinutes(plan.untilBed) },
        { label: '수면 관성 위험', value: plan.risk.label, tone: plan.risk.level },
      ]}
      verdict={plan.risk}
      stamp={{ label: 'NAP', value: '04' }}
    />
  )
}

export function Plan({ params }) {
  const plan = napPlan(params)
  return (
    <section className="plan" aria-labelledby="nap-plan-title">
      <div className="plan-head">
        <div className="plan-mark" aria-hidden="true">☾</div>
        <div>
          <h2 id="nap-plan-title">수면 단계와 수면 관성</h2>
          <p>{plan.start} 눕기 → {plan.wake} 기상</p>
        </div>
      </div>
      <div className="stage-bar" role="img" aria-label={`입면 5분 → ${plan.stageText}`}>
        <span className="stage n1" style={{ flexGrow: 5, flexBasis: 0 }}>입면</span>
        {plan.stages.map((stage) => (
          <span
            key={stage.label} className={`stage ${stage.tone}`}
            style={{ flexGrow: stage.minutes, flexBasis: 0 }}
          >
            {stage.label}
          </span>
        ))}
      </div>
      <p className="stage-legend mono">
        {[`입면 5분`, ...plan.stages.map((stage) => `${stage.label} ${stage.minutes}분`)].join(' · ')}
      </p>
      <RowList rows={plan.warnings.map((row) => ({
        key: row.label, when: row.label, text: row.text, mark: row.level === 'safe' ? 'OK' : '주의', tone: row.level,
      }))} />
      <p className="plan-note">
        수면 단계는 한 사이클을 가정한 참고 값이에요. 실제로는 알람을 못 듣고 깊은 잠에서 깨면 관성이 더 오래 갈 수 있습니다.
      </p>
    </section>
  )
}

export function Story({ params, meta }) {
  const plan = napPlan(params)
  return (
    <StoryFrame
      meta={meta}
      kicker="추천 기상 시각 · 입면 5분 포함"
      value={plan.wake}
      sub={`${plan.start}에 눕고 ${plan.mode.name} · 실제 수면 ${describeMinutes(plan.mode.minutes)}`}
      rows={[
        { label: '여유 없이 기상', value: plan.wakeBare },
        { label: '밤 취침까지', value: describeMinutes(plan.untilBed) },
        { label: '관성 위험', value: plan.risk.label },
        { label: '단계', value: plan.mode.stageText },
      ]}
      foot="입면 5분을 포함한 알람 시각 · 참고용 생활 계산기"
    />
  )
}
