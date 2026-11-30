import React from 'react'

// 9:16 스토리 카드의 공통 틀. 각 도구는 숫자와 문구만 넘긴다.
export function StoryFrame({ meta, kicker, value, range, sub, rows = [], foot }) {
  return (
    <>
      <div className="story-brand"><span aria-hidden="true">✦</span> 판독소</div>
      <div className="story-intro">
        <p>{meta.sub}</p>
        <strong>{meta.name}</strong>
      </div>
      <div className="story-card">
        <p className="story-kicker">{kicker}</p>
        <p className={`story-value${range ? ' range' : ''}`}>{value}</p>
        {sub ? <p className="story-sub">{sub}</p> : null}
        {rows.length > 0 && (
          <dl className="story-rows">
            {rows.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {foot ? <p className="story-foot">{foot}</p> : null}
      <div className="story-route mono">@sukkuppi · pandokso.pages.dev</div>
    </>
  )
}
