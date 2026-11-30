import React from 'react'

export function TimeField({ name, label, value, onChange }) {
  return (
    <label className="time-field">
      <span>{label}</span>
      <input type="time" name={name} lang="en-GB" required value={value} onChange={onChange} />
    </label>
  )
}

export function NumberField({ name, label, value, min, max, step = 1, unit, onChange, onBlur }) {
  return (
    <label className="time-field num-field">
      <span>{label}</span>
      <span className="num-wrap">
        <input
          type="number" inputMode="decimal" name={name} value={value}
          min={min} max={max} step={step} onChange={onChange} onBlur={onBlur}
        />
        {unit ? <em>{unit}</em> : null}
      </span>
    </label>
  )
}

export function ChoiceRow({ label, options, value, onPick, columns = 3, ariaLabel }) {
  return (
    <div className="choice-block">
      {label ? <p className="field-label">{label}</p> : null}
      <div className={`choice-row cols-${columns}`} role="group" aria-label={ariaLabel || label || '선택'}>
        {options.map((option) => (
          <button
            key={option.id} type="button" className="chip choice"
            aria-pressed={value === option.id}
            onClick={() => onPick(option.id)}
          >
            <strong>{option.label}</strong>
            {option.note ? <span>{option.note}</span> : null}
          </button>
        ))}
      </div>
    </div>
  )
}
