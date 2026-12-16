import React from 'react'

// 03~07 단편의 판독지. 항공권(01·02)과 달리 절취선·바코드·도장을 쓰지 않고,
// 큰 결과값 하나와 얇은 구분선으로만 읽히게 한다.
export function Readout({
  no, kicker, value, range, valueNote, sub, rows = [], verdict, children,
}) {
  return (
    <article className="readout">
      <header className="readout-head">
        <p className="readout-tag">판독 결과</p>
        <span className="readout-no mono" aria-hidden="true">{no}</span>
      </header>
      <div className="readout-hero">
        <p className="readout-kicker">{kicker}</p>
        <p className={`readout-value${range ? ' range' : ''}`}>{value}</p>
        {valueNote ? <p className="readout-note">{valueNote}</p> : null}
        {sub ? <p className="readout-sub">{sub}</p> : null}
      </div>
      {rows.length > 0 && (
        <dl className="readout-rows">
          {rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd className={row.tone ? `tone-${row.tone}` : undefined}>{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
      <div className="readout-verdict">
        <span className={`pill ${verdict.level}`}>{verdict.label}</span>
        <p>{verdict.text}</p>
      </div>
      <footer className="readout-foot mono">
        <span>판독소 · pandokso.pages.dev</span>
        <span>@sukkuppi</span>
      </footer>
    </article>
  )
}

export function RowList({ rows }) {
  return (
    <ul className="rowlist">
      {rows.map((row) => (
        <li key={row.key ?? row.label ?? row.when}>
          <span className="when mono">{row.when}</span>
          <span className="what">
            {row.label ? <strong>{row.label}</strong> : null}
            {row.text}
          </span>
          {row.mark ? <span className={`mark tone-${row.tone ?? 'safe'}`}>{row.mark}</span> : null}
        </li>
      ))}
    </ul>
  )
}
