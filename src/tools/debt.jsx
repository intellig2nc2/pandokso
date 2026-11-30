import React from 'react'
import { sleepDebtPlan } from '../calculators/debt.js'
import { describeHours } from '../calculators/time.js'
import { NumberField } from '../ui/fields.jsx'
import { Readout, RowList } from '../ui/Readout.jsx'
import { StoryFrame } from '../ui/StoryFrame.jsx'

export function Inputs({ params, onChange, onBlur }) {
  return (
    <section className="input-panel" aria-labelledby="debt-input-title">
      <h2 id="debt-input-title">이번 주 수면</h2>
      <div className="time-grid">
        <NumberField name="ideal" label="내 적정 수면" value={params.ideal} min={4} max={12} step={0.5} unit="시간" onChange={onChange} onBlur={onBlur} />
        <NumberField name="weekday" label="평일 평균" value={params.weekday} min={0} max={14} step={0.5} unit="시간" onChange={onChange} onBlur={onBlur} />
      </div>
      <div className="time-grid">
        <NumberField name="weekdays" label="평일 일수" value={params.weekdays} min={1} max={7} step={1} unit="일" onChange={onChange} onBlur={onBlur} />
        <NumberField name="weekend" label="주말 수면" value={params.weekend} min={0} max={14} step={0.5} unit="시간" onChange={onChange} onBlur={onBlur} />
      </div>
    </section>
  )
}

export function Result({ params }) {
  const plan = sleepDebtPlan(params)
  return (
    <Readout
      tag="수면 빚 계산기" badge="DEBT"
      kicker="이번 주 누적 수면 빚"
      value={describeHours(plan.debt)}
      valueNote={`적정 ${plan.ideal}시간 · 평일 ${plan.weekday}시간 × ${plan.weekdays}일`}
      sub={plan.headline}
      rows={[
        { label: '평일 하루 부족', value: describeHours(plan.deficitPerWeekday) },
        { label: '이번 주 실제 수면', value: describeHours(plan.weekActual) },
        { label: '주말 상환 가능', value: `−${describeHours(plan.repayment)}` },
        { label: '상환 후 남은 빚', value: describeHours(plan.remaining), tone: plan.grade.level },
      ]}
      verdict={plan.grade}
      stamp={{ label: 'DEBT', value: '05' }}
    />
  )
}

export function Plan({ params }) {
  const plan = sleepDebtPlan(params)
  const fill = Math.round(plan.fill * 100)
  return (
    <section className="plan" aria-labelledby="debt-plan-title">
      <div className="plan-head">
        <div className="plan-mark" aria-hidden="true">≡</div>
        <div>
          <h2 id="debt-plan-title">주말 몰아자기 상환 후</h2>
          <p>{plan.remainingHeadline}</p>
        </div>
      </div>
      <div className="debt-bar" role="img" aria-label={`주간 필요 수면 대비 빚 ${fill}%`}>
        <i style={{ width: `${Math.max(fill, plan.debt > 0 ? 4 : 0)}%` }} />
      </div>
      <div className="debt-legend mono">
        <span>주간 필요 {describeHours(plan.weekNeed)}</span>
        <span>빚 {fill}%</span>
      </div>
      <p className="field-label">다음 주 복구 플랜</p>
      <div className="day-grid">
        {plan.plan.rows.map((row) => (
          <div key={row.day} className={`day-chip${row.minutes ? '' : ' off'}`}>
            <span>{row.day}</span>
            <strong>{row.minutes ? `${row.minutes}분` : '쉼'}</strong>
          </div>
        ))}
      </div>
      <RowList rows={[{ key: 'plan', when: `${plan.plan.days}일`, label: '하루 30~45분씩', text: ` ${plan.plan.text}` }]} />
      <p className="plan-note">
        평일 부족분을 단순 합산한 값이에요. 주말 보충은 하루 2시간까지만 반영하고, 그 이상 늘리면 월요일 리듬이 밀립니다.
      </p>
    </section>
  )
}

export function Story({ params, meta }) {
  const plan = sleepDebtPlan(params)
  return (
    <StoryFrame
      meta={meta}
      kicker="이번 주 누적 수면 빚"
      value={describeHours(plan.debt)}
      sub={plan.headline}
      rows={[
        { label: '평일 하루 부족', value: describeHours(plan.deficitPerWeekday) },
        { label: '주말 상환', value: `−${describeHours(plan.repayment)}` },
        { label: '남은 빚', value: describeHours(plan.remaining) },
        { label: '복구', value: `하루 ${plan.plan.perDay || 0}분씩` },
      ]}
      foot="평일 부족분 기준 · 참고용 생활 계산기"
    />
  )
}
