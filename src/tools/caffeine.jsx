import React from 'react'
import { caffeinePlan, drinks, limits } from '../calculators/caffeine.js'
import { describeMinutes } from '../calculators/time.js'
import { ChoiceRow, NumberField, TimeField } from '../ui/fields.jsx'
import { Readout, RowList } from '../ui/Readout.jsx'
import { StoryFrame } from '../ui/StoryFrame.jsx'

export function Inputs({ params, onChange, onPick, onBlur }) {
  return (
    <section className="input-panel" aria-labelledby="cf-input-title">
      <h2 id="cf-input-title">오늘 마신 카페인</h2>
      <ChoiceRow
        label="음료 (1잔 평균 참고값)"
        options={drinks.map((drink) => ({ id: drink.id, label: drink.name, note: `${drink.mg}mg` }))}
        value={params.drink} onPick={(value) => onPick('drink', value)} columns={3} ariaLabel="음료 선택"
      />
      <div className="time-grid">
        <NumberField name="cups" label="잔 수" value={params.cups} min={1} max={6} step={1} unit="잔" onChange={onChange} onBlur={onBlur} />
        <TimeField name="last" label="마지막 섭취" value={params.last} onChange={onChange} />
      </div>
      <div className="time-grid one">
        <TimeField name="bed" label="평소 취침" value={params.bed} onChange={onChange} />
      </div>
      <ChoiceRow
        label="취침 때 남아도 되는 양"
        options={limits.map((limit) => ({ id: limit.id, label: limit.short, note: `잔류 ${limit.mg}mg` }))}
        value={params.limit} onPick={(value) => onPick('limit', value)} columns={2} ariaLabel="잔류 기준"
      />
    </section>
  )
}

export function Result({ params }) {
  const plan = caffeinePlan(params)
  const overMinutes = Math.max(0, Math.round(plan.cutoffHours * 60 - plan.elapsed))
  return (
    <Readout
      tag="카페인 컷오프" badge="T½ 5H"
      kicker={`오늘 마지노선 · 잔류 ${plan.limit.mg}mg 이하`}
      value={plan.cutoff}
      valueNote={`취침 ${plan.bed} · ${plan.drink.name} ${plan.cups}잔 ${plan.dose}mg`}
      sub={plan.overLimit
        ? `${plan.last} 섭취는 마지노선을 ${describeMinutes(overMinutes)} 넘겼어요. 취침 시 ${plan.residualText}가 남습니다.`
        : `이 시각 전에 마시면 취침 시 잔류가 ${plan.limit.mg}mg 이하로 떨어져요.`}
      rows={[
        { label: '오늘 섭취', value: `${plan.dose}mg` },
        { label: `취침 시 잔류 (${plan.bed})`, value: plan.residualText, tone: plan.verdict.level },
        { label: '잔류 50mg 마지노선', value: plan.cutoff50 },
        { label: '잔류 25mg 마지노선', value: plan.cutoff25 },
      ]}
      verdict={plan.verdict}
      stamp={{ label: 'CUTOFF', value: '03' }}
    />
  )
}

export function Plan({ params }) {
  const plan = caffeinePlan(params)
  return (
    <section className="plan" aria-labelledby="cf-plan-title">
      <div className="plan-head">
        <div className="plan-mark" aria-hidden="true">◑</div>
        <div>
          <h2 id="cf-plan-title">체내 카페인 소진 타임라인</h2>
          <p>{plan.last} 섭취 {plan.dose}mg · 반감기 5시간</p>
        </div>
      </div>
      <RowList rows={plan.timeline.map((row) => ({
        key: row.key,
        when: <>{row.clock}{row.nextDay ? <em> +1</em> : null}</>,
        label: row.isBedtime ? '취침' : row.label,
        text: row.isBedtime ? ' 취침 시각' : '',
        mark: row.mgText,
        tone: row.tone,
      }))} />
      <p className="plan-note">
        반감기 5시간(사람에 따라 2~10시간) 기준이에요. 흡수와 대사 속도는 개인차가 크고, +1은 날짜가 바뀐 시각입니다.
      </p>
    </section>
  )
}

export function Story({ params, meta }) {
  const plan = caffeinePlan(params)
  return (
    <StoryFrame
      meta={meta}
      kicker={`오늘 마지노선 · 잔류 ${plan.limit.mg}mg 이하`}
      value={plan.cutoff}
      sub={`취침 ${plan.bed} · ${plan.dose}mg 섭취 시 ${plan.residualText} 잔류`}
      rows={[
        { label: '섭취', value: `${plan.drink.name} ${plan.cups}잔` },
        { label: '잔류 25mg 시각', value: plan.otherCutoff },
        { label: '취침 시 잔류', value: plan.residualText },
        { label: '판정', value: plan.verdict.label },
      ]}
      foot="반감기 5시간 기준 · 참고용 생활 계산기"
    />
  )
}
