import React from 'react'
import { Barcode } from './Barcode.jsx'

export function Readout({
  tag, badge, kicker, value, range, valueNote, sub, rows = [], verdict, stamp, children,
}) {
  return (
    <div className="ticket readout">
      <div className="ticket-head">
        <span><i className="signal" aria-hidden="true" /> {tag}</span>
        <span className="mono badge">{badge}</span>
      </div>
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
      <div className="ticket-stub readout-foot">
        <div className="readout-verdict">
          <span className={`pill ${verdict.level}`}>{verdict.label}</span>
          <p>{verdict.text}</p>
        </div>
        <div className="stamp" aria-hidden="true">
          <span>{stamp.label}</span>
          <strong>{stamp.value}</strong>
          <span>✦</span>
        </div>
      </div>
      <div className="ticket-foot">
        <Barcode />
        <span className="mono">@sukkuppi</span>
      </div>
    </div>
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
