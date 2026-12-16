import React, { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './styles.css'
import {
  cityTime, cleanName, defaultName, describeDuration, initialCycles, initialTimes, isShareCancel, isTime, matchCity,
  normalizeCycle, recommendBedtimes, restoreCycle, restoreName, returnPlan, shareQuery, signed, storyFileName,
  withBedtime,
} from './sleep.js'
import {
  destinationCities, directionPhrase, findCity, quickCities,
  restoreTravel, travelPlan, travelQuery,
} from './travel.js'
import { fareFor } from './fares.js'
import { calculators, restoreCalcs, restoreToolKey, series } from './calculators/index.js'
import { Barcode } from './ui/Barcode.jsx'
import { NumberField, TimeField } from './ui/fields.jsx'
import * as CaffeineTool from './tools/caffeine.jsx'
import * as NapTool from './tools/nap.jsx'
import * as DebtTool from './tools/debt.jsx'
import * as AllnighterTool from './tools/allnighter.jsx'
import * as ShiftTool from './tools/shift.jsx'
import * as HetjeTool from './tools/hetje.jsx'

const calcViews = {
  caffeine: CaffeineTool,
  nap: NapTool,
  debt: DebtTool,
  allnighter: AllnighterTool,
  shift: ShiftTool,
  hetje: HetjeTool,
}

function shareFilesSupported() {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof File !== 'function') return false
  try {
    const probe = new File([new Blob([], { type: 'image/png' })], 'pandokso-icn.png', { type: 'image/png' })
    return navigator.canShare({ files: [probe] })
  } catch {
    return false
  }
}

const storyShareable = shareFilesSupported()

// 데스크톱에서는 파일 공유 시트보다 PNG 다운로드가 자연스럽다.
function isMobileDevice() {
  if (typeof navigator === 'undefined') return false
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
}

function downloadPng(blob, fileName) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

async function tryShareStory(blob, fileName, title = '수면시차 계산기') {
  if (!storyShareable || typeof File !== 'function') return 'unsupported'
  const file = new File([blob], fileName, { type: 'image/png' })
  if (!navigator.canShare?.({ files: [file] })) return 'unsupported'
  try {
    await navigator.share({ files: [file], title: `${title} · 판독소` })
    return 'shared'
  } catch (error) {
    return isShareCancel(error) ? 'canceled' : 'unsupported'
  }
}

function TimeFieldRemoved() { return null }

function BoardingPass({ city, times, now, name = defaultName }) {
  const verdict = city.airport === 'ICN'
    ? '당신의 몸은 서울 시간에 살고 있어요'
    : `당신의 몸은 이미 ${city.korean}에 삽니다`
  const fare = city.airport === 'ICN' ? null : fareFor(city.airport)

  return (
    <div className="ticket">
      <div className="ticket-head">
        <span><i className="signal" aria-hidden="true" /> 수면 보딩패스</span>
        <span className="mono badge">UTC{signed(city.offset)}</span>
      </div>
      <div className="ticket-route">
        <div className="airport">
          <span className="airport-name mono">SEOUL</span>
          <strong className="airport-code">ICN</strong>
        </div>
        <div className="flight-path" aria-hidden="true"><span>✈</span></div>
        <div className="airport destination">
          <span className="airport-name mono">{city.name}</span>
          <strong className="airport-code">{city.airport}</strong>
        </div>
      </div>
      <p className="verdict">{verdict}</p>
      <div className="fare">
        {fare ? (
          <>
            <p className="fare-line">당신은 이미 약 <strong>{fare.text}</strong>을 벌고 있습니다</p>
            <p className="fare-note mono">{fare.note}</p>
          </>
        ) : (
          <p className="fare-line">오늘도 한국 시간으로 순항 중</p>
        )}
      </div>
      <div className="ticket-stub">
        <dl className="ticket-details">
          <div><dt>현지 시각</dt><dd className="mono">{cityTime(now, city.offset)}</dd></div>
          <div><dt>서울과 시차</dt><dd>{signed(city.offset - 9)}시간</dd></div>
          <div><dt>탑승자</dt><dd className="passenger" title={name}>{name}</dd></div>
          <div><dt>좌석</dt><dd className="mono">{times.sleep}-{times.wake}</dd></div>
        </dl>
        <div className="stamp" aria-hidden="true">
          <span>ARRIVED</span>
          <strong>{city.name}</strong>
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

function ReturnPlan({ times, now, onChange, cycle, cycleText, cycles, onCycleInput, onCycleCommit, onPickCycles }) {
  const { days, steps } = returnPlan(times, now)
  const headline = days > 7 ? '지금은 시차 적응 중' : days ? `목표까지 ${days}일` : '목표 시간에 도착했어요'
  const recommendations = recommendBedtimes(times.tw, cycle)
  return (
    <section className="plan" aria-labelledby="plan-title">
      <div className="plan-head">
        <div className="plan-mark" aria-hidden="true">↶</div>
        <div>
          <h2 id="plan-title">한국인 복귀 플랜</h2>
          <p>{headline}</p>
        </div>
      </div>
      <div className="time-grid plan-time">
        <TimeField name="tw" label="목표 기상" value={times.tw} onChange={onChange} />
        <NumberField
          name="cycle" label="수면주기" value={cycleText} unit="분"
          min={60} max={120} step={5} onChange={onCycleInput} onBlur={onCycleCommit}
        />
      </div>
      <p className="plan-time-note">취침 시각은 목표 기상과 수면주기로 자동으로 정해져요.</p>
      <div className="cycle-chips" role="group" aria-label="추천 취침 시각">
        {recommendations.map(({ cycles: count, bedtime, duration }) => (
          <button
            key={count} type="button" className="chip"
            aria-pressed={cycles === count}
            onClick={() => onPickCycles(count)}
          >
            <strong>{bedtime}</strong>
            <span>{count}사이클 · {duration}</span>
          </button>
        ))}
      </div>
      <ol className="timeline">
        {steps.map((step) => (
          <li key={step.label}>
            <span className="timeline-dot" aria-hidden="true" />
            <div className="step-head">
              <strong>{step.label}</strong>
              <time dateTime={step.date}>{step.shortDate}</time>
              <span className="countdown mono">{step.countdown}</span>
            </div>
            <div className="step-times">
              <span>취침 <strong>{step.bedtime}</strong></span>
              <span>기상 <strong>{step.wakeTime}</strong></span>
            </div>
            <p className="sunlight"><span aria-hidden="true">☀</span> 아침 햇빛 {step.sunlight}분</p>
          </li>
        ))}
      </ol>
      <p className="plan-note">하루 45~60분씩 앞당기고, 마지막 날은 남은 차이만 맞춰요. 날짜는 한국 시간 기준이에요.</p>
    </section>
  )
}

function Sidebar({
  tool, open, navRef, closeRef, onSelectTool, onGuide, onClose,
}) {
  return (
    <aside id="site-nav" ref={navRef} className={`nav${open ? ' open' : ''}`} aria-label="계산기 메뉴">
      <div className="nav-head">
        <span className="nav-brand">
          <span className="brand-mark" aria-hidden="true">✈</span>
          <span className="nav-brand-text">
            <strong>판독소</strong>
            <small className="mono">PANDOKSO</small>
          </span>
        </span>
        <button type="button" className="nav-close" ref={closeRef} onClick={onClose} aria-label="메뉴 닫기">✕</button>
      </div>
      <nav className="nav-list" aria-label="계산기">
        <p className="nav-label">단편 시리즈</p>
        {Object.entries(series).map(([key, item]) => (
          <button
            key={key} type="button" className="nav-item"
            aria-current={tool === key ? 'page' : undefined}
            onClick={() => onSelectTool(key)}
          >
            <span className="nav-icon" aria-hidden="true">{item.icon}</span>
            <span className="nav-text"><strong>{item.name}</strong><small>{item.sub}</small></span>
            <span className="nav-no mono" aria-hidden="true">{item.no}</span>
          </button>
        ))}
        <p className="nav-label">더 보기</p>
        <button type="button" className="nav-item nav-link" onClick={onGuide}>
          <span className="nav-icon" aria-hidden="true">☰</span>
          <span className="nav-text"><strong>수면시차 가이드</strong></span>
        </button>
      </nav>
      <div className="nav-foot mono">@sukkuppi · KST 기준</div>
    </aside>
  )
}

function TravelPass({ plan, travel, now }) {
  const { city } = plan
  const diff = plan.diff
  const verdict = diff === 0
    ? `${city.korean}, 서울과 시차가 없어요`
    : `서울보다 ${Math.abs(diff)}시간 ${diff < 0 ? '느린' : '빠른'} 도시, ${city.korean}`

  return (
    <div className="ticket travel-pass">
      <div className="ticket-head">
        <span><i className="signal" aria-hidden="true" /> 여행 시차 준비</span>
        <span className="mono badge">UTC{signed(city.offset)}</span>
      </div>
      <div className="ticket-route">
        <div className="airport">
          <span className="airport-name mono">SEOUL</span>
          <strong className="airport-code">ICN</strong>
        </div>
        <div className="flight-path" aria-hidden="true"><span>✈</span></div>
        <div className="airport destination">
          <span className="airport-name mono">{city.name}</span>
          <strong className="airport-code">{city.airport}</strong>
        </div>
      </div>
      <p className="verdict">{verdict}</p>
      <div className="kst-window">
        <p className="kst-label">현지 리듬에 맞춘 한국 기준 수면</p>
        <p className="kst-times mono">{plan.sleep} <span aria-hidden="true">→</span> {plan.wake}</p>
        <p className="kst-note">현지 {travel.targetSleep}~{travel.targetWake} · {describeDuration(plan.duration)} 수면</p>
        <p className="kst-note">한국에서 이 시간에 자고 일어나면 같은 리듬이 돼요</p>
      </div>
      <div className="ticket-stub">
        <dl className="ticket-details">
          <div><dt>현지 시각</dt><dd className="mono">{cityTime(now, city.offset)}</dd></div>
          <div><dt>서울과 시차</dt><dd>{directionPhrase(diff)}</dd></div>
          <div><dt>현지 목표 · {city.airport}</dt><dd className="mono">{travel.targetSleep}-{travel.targetWake}</dd></div>
          <div><dt>내 리듬 · KST</dt><dd className="mono">{travel.homeSleep}-{travel.homeWake}</dd></div>
        </dl>
        <div className="stamp" aria-hidden="true">
          <span>READY</span>
          <strong>{city.airport}</strong>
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

function TravelPlan({ plan }) {
  const headline = plan.days
    ? `${plan.shiftText} ${plan.directionLabel} · ${plan.days}일`
    : '조정 없이 출국해도 돼요'
  return (
    <section className="plan travel-plan" aria-labelledby="travel-plan-title">
      <div className="plan-head">
        <div className="plan-mark" aria-hidden="true">↗</div>
        <div>
          <h2 id="travel-plan-title">출국 전 적응 플랜</h2>
          <p>{headline}</p>
        </div>
      </div>
      <p className="shift-summary">
        <strong>{plan.startBefore}</strong>
        {plan.days ? ` ${plan.dailyText} ${plan.directionVerb}면 출국일에 현지 리듬에 가까워져요.` : ' 지금 수면 시간이 현지 목표와 거의 같아요.'}
      </p>
      {plan.days > 0 && (
        <ol className="timeline">
          {plan.steps.map((step) => (
            <li key={step.label}>
              <span className="timeline-dot" aria-hidden="true" />
              <div className="step-head">
                <strong>{step.label}</strong>
                <span className="countdown mono">{step.countdown}</span>
              </div>
              <div className="step-times">
                <span>취침 <strong>{step.bedtime}</strong></span>
                <span>기상 <strong>{step.wakeTime}</strong></span>
              </div>
            </li>
          ))}
        </ol>
      )}
      {plan.days > 0 && (
        <p className="plan-note">
          날짜는 한국 시간 기준이고, 하루 {plan.step}분씩 취침 시각을 옮겨요. 시차 적응 속도는 사람마다 달라서 컨디션에 맞춰 조절하세요.
        </p>
      )}
    </section>
  )
}

function TravelCalculator({ travel, onChange, onPickCity, onPickTargetSleep }) {
  const city = findCity(travel.city)
  const recommendations = recommendBedtimes(travel.targetWake, 90)
  return (
    <>
      <section className="input-panel travel-panel" aria-labelledby="travel-input-title">
        <h2 id="travel-input-title">어디로 가시나요?</h2>
        <label className="city-field">
          <span>가고 싶은 도시</span>
          <select name="city" value={travel.city} onChange={onChange}>
            {destinationCities.map((item) => (
              <option key={item.airport} value={item.airport}>
                {item.korean} · {item.airport} (UTC{signed(item.offset)})
              </option>
            ))}
          </select>
        </label>
        <div className="city-chips" role="group" aria-label="인기 도시">
          {quickCities.map((item) => (
            <button
              key={item.airport} type="button" className="chip city-chip"
              aria-pressed={travel.city === item.airport}
              onClick={() => onPickCity(item.airport)}
            >
              <strong>{item.korean}</strong>
              <span>{item.offset === 9 ? '시차 없음' : `${signed(item.offset - 9)}시간`}</span>
            </button>
          ))}
        </div>
        <p className="field-label">현지에서 맞추고 싶은 시간</p>
        <div className="time-grid">
          <TimeField name="targetSleep" label="현지 목표 취침" value={travel.targetSleep} onChange={onChange} />
          <TimeField name="targetWake" label="현지 목표 기상" value={travel.targetWake} onChange={onChange} />
        </div>
        <div className="cycle-chips" role="group" aria-label="90분 수면주기 기준 추천 취침">
          {recommendations.map(({ cycles, bedtime, duration }) => (
            <button
              key={cycles} type="button" className="chip"
              aria-pressed={travel.targetSleep === bedtime}
              onClick={() => onPickTargetSleep(bedtime)}
            >
              <strong>{bedtime}</strong>
              <span>{cycles}사이클 · {duration}</span>
            </button>
          ))}
        </div>
        <p className="field-label">지금 내 한국 수면 시간</p>
        <div className="time-grid">
          <TimeField name="homeSleep" label="현재 취침" value={travel.homeSleep} onChange={onChange} />
          <TimeField name="homeWake" label="현재 기상" value={travel.homeWake} onChange={onChange} />
        </div>
        <p className="city-note mono">ICN {signed(9)} · {city.airport} {signed(city.offset)} · {city.korean}</p>
      </section>
    </>
  )
}

function CalcPage({ tool, view, params, onChange, onPick, onBlur, onSaveStory, onCopyLink, saving, notice, shareUrl }) {
  const meta = series[tool]
  const { Inputs, Result, Plan } = view
  return (
    <>
      <section className="hero" aria-labelledby="page-title" data-enter>
        <p className="hero-series">단편 <span className="mono">{meta.no}</span></p>
        <h1 id="page-title">{meta.name}</h1>
        <p>{meta.blurb}</p>
      </section>

      <Inputs params={params} onChange={onChange} onPick={onPick} onBlur={onBlur} />

      <section className="result" data-tool={tool} aria-label={`${meta.name} 결과`}>
        <Result params={params} onPick={onPick} />
        <div className="actions">
          <button className="save" type="button" disabled={saving} onClick={onSaveStory}>
            <span aria-hidden="true">{storyShareable ? '⇧' : '⇩'}</span>
            {saving ? '이미지 만드는 중…' : storyShareable ? '스토리 공유 · 저장' : '스토리 PNG 저장'}
          </button>
          <button className="share" type="button" onClick={onCopyLink}>
            <span aria-hidden="true">↗</span> 링크 복사
          </button>
        </div>
        <p className="feedback" role="status">{notice}</p>
        {shareUrl && <input className="share-url" aria-label="공유 링크" value={shareUrl} readOnly onFocus={(event) => event.currentTarget.select()} />}
      </section>

      <Plan params={params} />
      <p className="disclaimer">{meta.disclaimer}</p>
    </>
  )
}

function App() {
  const [tool, setTool] = useState(() => restoreToolKey(window.location.search))
  const [times, setTimes] = useState(() => initialTimes(window.location.search))
  const [name, setName] = useState(() => restoreName(window.location.search))
  const [nameText, setNameText] = useState(() => {
    const value = restoreName(window.location.search)
    return value === defaultName ? '' : value
  })
  const [cycle, setCycle] = useState(() => restoreCycle(window.location.search))
  const [cycleText, setCycleText] = useState(() => String(restoreCycle(window.location.search)))
  const [cycles, setCycles] = useState(() => initialCycles(window.location.search))
  const [travel, setTravel] = useState(() => restoreTravel(window.location.search))
  const [calc, setCalc] = useState(() => restoreCalcs(window.location.search))
  const [navOpen, setNavOpen] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [saving, setSaving] = useState(false)
  const [story, setStory] = useState(null)
  const [notice, setNotice] = useState('')
  const [shareUrl, setShareUrl] = useState('')
  const storyRef = useRef(null)
  const privacyRef = useRef(null)
  const menuRef = useRef(null)
  const navRef = useRef(null)
  const closeRef = useRef(null)
  const city = matchCity(times.sleep, times.wake)
  const plan = useMemo(() => travelPlan(travel), [travel])

  useEffect(() => {
    const tick = () => setNow(new Date())
    const timer = window.setInterval(tick, 1000 * 15)
    const restore = () => {
      const search = window.location.search
      const passenger = restoreName(search)
      const minutes = restoreCycle(search)
      setTool(restoreToolKey(search))
      setTravel(restoreTravel(search))
      setCalc(restoreCalcs(search))
      setTimes(initialTimes(search))
      setName(passenger)
      setNameText(passenger === defaultName ? '' : passenger)
      setCycle(minutes)
      setCycleText(String(minutes))
      setCycles(initialCycles(search))
      setNavOpen(false)
    }
    window.addEventListener('popstate', restore)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('popstate', restore)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  useEffect(() => {
    if (!navOpen) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setNavOpen(false)
        menuRef.current?.focus()
        return
      }
      // 메뉴가 열려 있으면 Tab 초점이 드로어 안에서만 돌게 한다.
      if (event.key === 'Tab') {
        const nodes = [...(navRef.current?.querySelectorAll('button:not(:disabled), a[href], input, select') ?? [])]
        if (!nodes.length) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        const active = document.activeElement
        if (!navRef.current.contains(active)) {
          event.preventDefault()
          ;(event.shiftKey ? last : first).focus()
        } else if (event.shiftKey && active === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && active === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [navOpen])

  useEffect(() => {
    if (!navOpen) return undefined
    closeRef.current?.focus()
    return undefined
  }, [navOpen])

  useEffect(() => {
    const meta = series[tool]
    document.title = `${meta.name} · 판독소`
    const description = `${meta.name} — ${meta.blurb} 판독소(Pandokso) 단편 시리즈 ${meta.no}.`
    document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', `${meta.name} · 판독소`)
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description)
  }, [tool])

  function queryFor(next = {}) {
    const nextTool = next.tool ?? tool
    if (nextTool === 'travel') return travelQuery(next.travel ?? travel)
    if (nextTool !== 'body') return calculators[nextTool].query((next.calc ?? calc)[nextTool])
    return shareQuery(next.times ?? times, next.cycle ?? cycle, next.name ?? name)
  }

  function syncUrl(patch = {}, push = false) {
    const url = new URL(window.location.href)
    url.search = queryFor(patch)
    if (push) window.history.pushState(null, '', url)
    else window.history.replaceState(null, '', url)
    setShareUrl('')
    setNotice('')
  }

  function selectTool(next) {
    if (next === tool) {
      setNavOpen(false)
      window.scrollTo({ top: 0 })
      return
    }
    setTool(next)
    setNavOpen(false)
    syncUrl({ tool: next }, true)
    window.scrollTo({ top: 0 })
  }

  function openNav() {
    setNavOpen(true)
  }

  function closeNav() {
    setNavOpen(false)
    menuRef.current?.focus()
  }

  function goGuide() {
    setNavOpen(false)
    const target = document.getElementById('guide-title')
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
    }
  }

  function updateTime(event) {
    const { name: key, value } = event.currentTarget
    if (!isTime(value)) return
    const base = { ...times, [key]: value }
    // 목표 기상만 직접 받고, 취침은 고른 사이클 수로 자동 계산한다.
    const next = key === 'tw' ? withBedtime(base, cycles, cycle) : base
    setTimes(next)
    syncUrl({ times: next })
  }

  function updateTravel(event) {
    const { name: key, value } = event.currentTarget
    if (key !== 'city' && !isTime(value)) return
    const next = { ...travel, [key]: value }
    setTravel(next)
    syncUrl({ tool: 'travel', travel: next })
  }

  function pickCity(airport) {
    const next = { ...travel, city: airport }
    setTravel(next)
    syncUrl({ tool: 'travel', travel: next })
  }

  function pickTargetSleep(bedtime) {
    const next = { ...travel, targetSleep: bedtime }
    setTravel(next)
    syncUrl({ tool: 'travel', travel: next })
  }

  function updateCalc(event) {
    const { name: key, value, type } = event.currentTarget
    if (type === 'time' && !isTime(value)) return
    const nextCalc = { ...calc, [tool]: { ...calc[tool], [key]: value } }
    setCalc(nextCalc)
    syncUrl({ tool, calc: nextCalc })
  }

  function pickCalc(key, value) {
    // 칩 하나로 여러 값을 바꿀 때는 객체를 넘긴다(예: 거래소를 바꾸며 진입가·원금도 초기화).
    const patch = key && typeof key === 'object' ? key : { [key]: value }
    const nextCalc = { ...calc, [tool]: { ...calc[tool], ...patch } }
    setCalc(nextCalc)
    syncUrl({ tool, calc: nextCalc })
  }

  // 숫자 입력을 벗어날 때 계산기 범위로 정리해 화면과 URL 값을 맞춘다.
  function normalizeCalc() {
    const definition = calculators[tool]
    if (!definition) return
    const normalized = definition.restore('?' + definition.query(calc[tool]))
    const nextCalc = { ...calc, [tool]: normalized }
    setCalc(nextCalc)
    syncUrl({ tool, calc: nextCalc })
  }

  function updatePassenger(event) {
    const raw = event.currentTarget.value
    const next = cleanName(raw)
    setNameText(raw)
    setName(next)
    syncUrl({ name: next })
  }

  function commitPassenger() {
    const next = cleanName(nameText)
    setNameText(next === defaultName ? '' : next)
    setName(next)
    syncUrl({ name: next })
  }

  function updateCycle(event) {
    const raw = event.currentTarget.value
    setCycleText(raw)
    if (!raw.trim()) return
    const nextCycle = normalizeCycle(raw)
    const next = withBedtime(times, cycles, nextCycle)
    setCycle(nextCycle)
    setTimes(next)
    syncUrl({ times: next, cycle: nextCycle })
  }

  function commitCycle() {
    const nextCycle = normalizeCycle(cycleText)
    const next = withBedtime(times, cycles, nextCycle)
    setCycle(nextCycle)
    setCycleText(String(nextCycle))
    setTimes(next)
    syncUrl({ times: next, cycle: nextCycle })
  }

  function pickCycles(count) {
    const next = withBedtime(times, count, cycle)
    setCycles(count)
    setTimes(next)
    syncUrl({ times: next })
  }

  function shareHref() {
    const url = new URL(window.location.pathname, window.location.origin)
    url.search = queryFor()
    return url.href
  }

  async function copyLink() {
    const href = shareHref()
    try {
      await navigator.clipboard.writeText(href)
      setShareUrl('')
      setNotice('공유 링크를 복사했어요.')
    } catch {
      setShareUrl(href)
      setNotice('아래의 공유 링크를 복사해 주세요.')
    }
  }

  async function saveStory() {
    if (saving) return
    const activeTool = tool
    setSaving(true)
    setNotice('')
    try {
      // 08 했제와 그랬제는 카드 전체를 Canvas 2D(1080×1920)로 직접 그린다.
      const renderStory = calcViews[activeTool]?.renderStoryBlob
      let blob
      if (renderStory) {
        blob = await renderStory(calc[activeTool], series[activeTool])
      } else {
        flushSync(() => setStory(activeTool === 'body'
          ? { tool: 'body', city, times, name, now: new Date() }
          : activeTool === 'travel'
            ? { tool: 'travel', plan, travel, now: new Date() }
            : { tool: activeTool, params: calc[activeTool] }))
        const { default: html2canvas } = await import('html2canvas')
        await document.fonts.ready
        const canvas = await html2canvas(storyRef.current, {
          backgroundColor: '#0b1020', width: 360, height: 640, scale: 3, logging: false,
        })
        blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
      }
      if (!blob) throw new Error('PNG export failed')
      const fileName = storyFileName(activeTool === 'body' ? city.airport : activeTool)
      const outcome = renderStory && activeTool !== 'travel' && !isMobileDevice()
        ? 'unsupported'
        : await tryShareStory(blob, fileName, series[activeTool].name)
      if (outcome === 'shared') {
        setNotice('스토리를 공유했어요.')
      } else if (outcome === 'canceled') {
        setNotice('')
      } else {
        downloadPng(blob, fileName)
        setNotice('스토리 이미지 다운로드를 시작했어요.')
      }
    } catch (error) {
      setNotice(error?.message === 'not-ready'
        ? '매수·매도 가격을 먼저 채워 주세요.'
        : '이미지를 저장하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setStory(null)
      setSaving(false)
    }
  }

  return (
    <div className={`app-shell${navOpen ? ' nav-open' : ''}`}>
      <a className="skip-link" href="#main">본문으로 바로 가기</a>
      <Sidebar
        tool={tool} open={navOpen} navRef={navRef} closeRef={closeRef}
        onSelectTool={selectTool} onGuide={goGuide} onClose={closeNav}
      />
      {navOpen && <button type="button" className="scrim" aria-label="메뉴 닫기" onClick={closeNav} />}
      <div className="site">
        <header className="site-header">
          <button
            type="button" className="menu-button" ref={menuRef}
            aria-controls="site-nav" aria-expanded={navOpen} onClick={openNav}
          >
            <span aria-hidden="true">☰</span><span className="sr-only">메뉴 열기</span>
          </button>
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">{series[tool].no === '01' ? '✈' : series[tool].icon}</span>
            <span className="brand-name">{series[tool].name}</span>
          </div>
          {series[tool].code ? (
            <span className="mono header-code">
              {series[tool].code[0]} <span aria-hidden="true">{series[tool].code[1]}</span> {series[tool].code[2]}
            </span>
          ) : null}
        </header>
        <main id="main">
          {tool === 'travel' && (
            <>
              <section className="hero" aria-labelledby="page-title" data-enter>
                <p className="hero-series">단편 <span className="mono">02</span></p>
                <h1 id="page-title">여행 시차 준비</h1>
                <p>가고 싶은 도시의 현지 리듬을 한국 시간으로 미리 맞춰 보세요.</p>
              </section>

              <TravelCalculator
                travel={travel} onChange={updateTravel}
                onPickCity={pickCity} onPickTargetSleep={pickTargetSleep}
              />

              <section className="result" aria-label="여행 시차 결과">
                {plan
                  ? <TravelPass plan={plan} travel={travel} now={now} />
                  : <p className="empty-ticket" role="status">수면 시간을 계산할 수 있도록 취침과 기상 시각을 다르게 입력해 주세요.</p>}
                <div className="actions">
                  <button className="save" type="button" disabled={saving || !plan} onClick={saveStory}>
                    <span aria-hidden="true">{storyShareable ? '⇧' : '⇩'}</span>
                    {saving ? '이미지 만드는 중…' : storyShareable ? '스토리 공유 · 저장' : '스토리 PNG 저장'}
                  </button>
                  <button className="share" type="button" onClick={copyLink}>
                    <span aria-hidden="true">↗</span> 링크 복사
                  </button>
                </div>
                <p className="feedback" role="status">{notice}</p>
                {shareUrl && <input className="share-url" aria-label="공유 링크" value={shareUrl} readOnly onFocus={(event) => event.currentTarget.select()} />}
              </section>

              {plan && plan.duration > 0 && <TravelPlan plan={plan} />}
            </>
          )}

          {tool === 'body' && (
            <>
              <section className="hero" aria-labelledby="page-title" data-enter>
                <p className="hero-series">단편 <span className="mono">01</span></p>
                <h1 id="page-title">수면시차 계산기</h1>
                <p>내 몸은 지금 어느 시간대에 있을까?</p>
              </section>

              <section className="input-panel" aria-labelledby="input-title">
                <h2 id="input-title">요즘 수면 시간</h2>
                <div className="time-grid">
                  <TimeField name="sleep" label="취침" value={times.sleep} onChange={updateTime} />
                  <TimeField name="wake" label="기상" value={times.wake} onChange={updateTime} />
                </div>
                <label className="time-field name-field">
                  <span>탑승자 이름 / 아이디 <span className="optional">선택</span></span>
                  <input
                    type="text" name="name" value={nameText} maxLength={16}
                    placeholder="@sukkuppi 또는 닉네임" autoComplete="off" spellCheck={false}
                    onChange={updatePassenger} onBlur={commitPassenger}
                  />
                </label>
              </section>

              <section className="result" aria-label="수면시차 결과">
                {city.duration > 0
                  ? <BoardingPass city={city} times={times} now={now} name={name} />
                  : <p className="empty-ticket" role="status">수면 시간을 계산할 수 있도록 취침과 기상 시각을 다르게 입력해 주세요.</p>}
                <div className="actions">
                  <button className="save" type="button" disabled={saving || city.duration === 0} onClick={saveStory}>
                    <span aria-hidden="true">{storyShareable ? '⇧' : '⇩'}</span>
                    {saving ? '이미지 만드는 중…' : storyShareable ? '스토리 공유 · 저장' : '스토리 PNG 저장'}
                  </button>
                  <button className="share" type="button" onClick={copyLink}>
                    <span aria-hidden="true">↗</span> 링크 복사
                  </button>
                </div>
                <p className="feedback" role="status">{notice}</p>
                {shareUrl && <input className="share-url" aria-label="공유 링크" value={shareUrl} readOnly onFocus={(event) => event.currentTarget.select()} />}
              </section>

              <ReturnPlan
                times={times} now={now} onChange={updateTime}
                cycle={cycle} cycleText={cycleText} cycles={cycles}
                onCycleInput={updateCycle} onCycleCommit={commitCycle} onPickCycles={pickCycles}
              />
            </>
          )}

          {calcViews[tool] && (
            <CalcPage
              tool={tool} view={calcViews[tool]} params={calc[tool]}
              onChange={updateCalc} onPick={pickCalc} onBlur={normalizeCalc}
              onSaveStory={saveStory} onCopyLink={copyLink}
              saving={saving} notice={notice} shareUrl={shareUrl}
            />
          )}

          <section className="guides" aria-labelledby="guide-title">
            <h2 id="guide-title">{series[tool].guideTitle ?? `${series[tool].name} 가이드`}</h2>
            {series[tool].guides.map(({ title, text, source, credit }) => (
              <details key={title} name="sleep-guides">
                <summary>{title}</summary>
                <p>{text} <a href={source} target="_blank" rel="noreferrer">{credit} 자료</a></p>
              </details>
            ))}
          </section>
        </main>

        <footer className="site-footer">
          <span>판독소 (Pandokso) · 표준 UTC 오프셋 기준</span>
          <button type="button" onClick={() => privacyRef.current.showModal()}>개인정보처리방침</button>
        </footer>
      </div>

      <dialog
        ref={privacyRef} aria-labelledby="privacy-title"
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}
      >
        <h2 id="privacy-title">판독소 개인정보처리방침</h2>
        <p className="privacy-date mono">최종 수정 2026.12.16</p>
        <p><strong>판독소(Pandokso)</strong>는 회원가입·로그인 없이 브라우저에서 바로 쓰는 생활 계산기 모음입니다. 입력값은 브라우저 안에서만 계산하며, 판독소가 운영하는 서버에 저장하거나 전송하지 않습니다.</p>
        <p>바꾼 취침·기상 시각과 수면주기, 탑승자 이름, 여행 도시, 계산기 입력값은 현재 주소와 복사한 공유 링크의 URL 파라미터에 남습니다. 공유 링크를 받은 사람은 이 값을 볼 수 있고, 해당 주소를 열면 파라미터가 정적 호스팅(Cloudflare Pages)의 접속 기록에 남을 수 있습니다.</p>
        <p>08 했제와 그랬제는 현재가와 일봉을 받기 위해 업비트·빗썸·바이낸스의 공개 시세 API를 브라우저에서 직접 호출합니다. 이때 종목 티커만 전달하며 이름이나 투자 원금은 거래소로 보내지 않습니다. 판독소는 광고·분석용 쿠키를 사용하지 않습니다.</p>
        <p>스토리 이미지는 브라우저에서 만들어 기기에 저장하거나, 직접 고른 앱으로만 공유됩니다.</p>
        <form method="dialog"><button type="submit">닫기</button></form>
      </dialog>

      {story && <div className="story-offscreen" aria-hidden="true">
        <div className="story" ref={storyRef}>
          {story.tool === 'body' ? (
            <>
              <div className="story-brand"><span aria-hidden="true">✈</span> 판독소</div>
              <div className="story-intro">
                <p>내 몸은 지금 어느 시간대에 있을까?</p>
                <strong>수면시차 계산기</strong>
              </div>
              <BoardingPass {...story} />
              <div className="story-route mono">ICN <span aria-hidden="true">→</span> {story.city.airport}</div>
            </>
          ) : story.tool === 'travel' ? (
            <>
              <div className="story-brand"><span aria-hidden="true">✈</span> 판독소</div>
              <div className="story-intro">
                <p>가고 싶은 도시의 현지 리듬을 미리 맞춰 보세요.</p>
                <strong>여행 시차 준비</strong>
              </div>
              <TravelPass plan={story.plan} travel={story.travel} now={story.now} />
              <div className="story-route mono">ICN <span aria-hidden="true">→</span> {story.plan.city.airport}</div>
            </>
          ) : (
            (() => {
              const Story = calcViews[story.tool]?.Story
              return Story ? <Story params={story.params} meta={series[story.tool]} /> : null
            })()
          )}
        </div>
      </div>}
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
