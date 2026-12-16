import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  cachedCandles, candleKey, chipPrice, closeOn, dateLabel, dateRange, dateShort, exchanges,
  formatMoneyExact, formatMoneyTick, formatMoneyTickUnit, formatPercent, formatPrice, hetjeChart, hetjePlan, leverageOptions,
  maxLeverage, messageFor, quickCoins, rememberCandles, searchCoins, todayISO,
} from '../calculators/hetje.js'
import { fetchBinancePrice, fetchCandles, fetchKrwMarkets, fetchKrwPrice, kstClock, priceSourceLabel } from '../market.js'
import { badgeFor, hexClipPath } from '../assets/badges/index.js'
import { renderStoryBlob } from './hetjeStory.js'
import { NumberField } from '../ui/fields.jsx'
import { RowList } from '../ui/Readout.jsx'

export { renderStoryBlob }

// 30초에 한 번 다시 읽되, 거래소가 요청 한도(429)로 막으면 2분 쉰 뒤에 다시 시도한다.
// 실패해도 수동 입력으로 계속 계산할 수 있다.
function useLivePrice(market, coin, onLive) {
  const [state, setState] = useState({ status: 'idle', value: 0, at: 0, code: '', source: '' })
  const [tick, setTick] = useState(0)
  const liveRef = useRef(onLive)
  const sentRef = useRef('')
  const cooldownRef = useRef(0)
  liveRef.current = onLive

  useEffect(() => {
    sentRef.current = ''
    cooldownRef.current = 0
  }, [market, coin])

  useEffect(() => {
    let alive = true
    const controller = new AbortController()
    // 종목·마켓을 바꾸면 이전 시세를 지우고 새로 읽는다.
    setState({ status: 'loading', value: 0, at: 0, code: '', source: '' })
    const load = async () => {
      if (Date.now() < cooldownRef.current) return
      try {
        let value = 0
        let source = ''
        if (market === 'binance') {
          value = await fetchBinancePrice(coin, controller.signal)
          source = value ? 'binance' : ''
        } else {
          // 업비트가 요청 한도에 걸리면 빗썸 KRW 시세로 대신 받아 온다.
          const ticker = await fetchKrwPrice(coin, controller.signal)
          value = ticker.price
          source = ticker.source
        }
        if (!alive) return
        if (!value) {
          setState({ status: 'missing', value: 0, at: Date.now(), code: '', source: '' })
          return
        }
        setState({ status: 'ok', value, at: Date.now(), code: '', source })
        cooldownRef.current = 0
        const text = String(value)
        if (text !== sentRef.current) {
          sentRef.current = text
          liveRef.current('live', text)
        }
      } catch (error) {
        if (!alive || error?.name === 'AbortError') return
        if (error?.code === 'rate') cooldownRef.current = Date.now() + 120_000
        setState({ status: 'error', value: 0, at: Date.now(), code: error?.code ?? '', source: '' })
      }
    }
    load()
    const timer = window.setInterval(load, 30_000)
    return () => {
      alive = false
      window.clearInterval(timer)
      controller.abort()
    }
  }, [market, coin, tick])

  return { ...state, reload: () => setTick((value) => value + 1) }
}

// 매수일·매도일 사이 일봉을 받아 매수가·매도가를 채운다.
// 실패하면 비워 두고 직접 입력한 값으로 계산한다.
function useDailyCandles(params, onPick) {
  const [state, setState] = useState({ status: 'idle', key: '', count: 0, code: '', source: '' })
  const latest = useRef({ params, onPick })
  const autoRef = useRef({ entry: '', manual: '', entryKey: '', exitKey: '' })
  latest.current = { params, onPick }

  const range = dateRange(params)
  const holding = params.holding !== '0'
  const exitDate = holding ? todayISO() : range.to
  const entryKey = `${params.market}:${params.coin}:${range.from}`
  const exitKey = `${params.market}:${params.coin}:${exitDate}`

  useEffect(() => {
    if (!range.valid) {
      setState({ status: 'invalid', key: '', count: 0, code: '', source: '' })
      return undefined
    }
    const key = candleKey(params.market, params.coin, range.from, range.to)
    const cached = cachedCandles(key)
    if (cached.length) {
      setState({ status: 'ok', key, count: cached.length, code: '', source: '' })
      return undefined
    }
    let alive = true
    const controller = new AbortController()
    setState({ status: 'loading', key, count: 0, code: '', source: '' })
    fetchCandles(params.market, params.coin, range.from, range.to, controller.signal)
      .then(({ list, source }) => {
        if (!alive) return
        rememberCandles(key, list)
        setState({ status: list.length ? 'ok' : 'empty', key, count: list.length, code: '', source })
      })
      .catch((error) => {
        if (!alive || error?.name === 'AbortError') return
        setState({ status: 'error', key, count: 0, code: error?.code ?? 'http', source: '' })
      })
    return () => {
      alive = false
      controller.abort()
    }
  }, [params.market, params.coin, range.from, range.to, range.valid])

  // 일봉이 도착하면 그날 종가로 매수가·매도가를 채운다.
  // 손으로 고친 값은 날짜·종목을 바꾸기 전까지 건드리지 않는다.
  useEffect(() => {
    if (state.status !== 'ok') return
    const list = cachedCandles(state.key)
    if (!list.length) return
    const { params: current, onPick: pick } = latest.current
    const auto = autoRef.current
    const patch = {}
    const buyClose = closeOn(list, range.from)
    if (buyClose && (auto.entryKey !== entryKey || !current.entry || current.entry === auto.entry)) {
      patch.entry = chipPrice(buyClose)
    }
    if (current.holding === '0') {
      const sellClose = closeOn(list, exitDate)
      if (sellClose && (auto.exitKey !== exitKey || !current.manual || current.manual === auto.manual)) {
        patch.manual = chipPrice(sellClose)
      }
    }
    auto.entryKey = entryKey
    auto.exitKey = exitKey
    if (patch.entry) auto.entry = patch.entry
    if (patch.manual) auto.manual = patch.manual
    if (Object.keys(patch).length) pick(patch)
  }, [state.status, state.key, entryKey, exitKey, range.from, exitDate])

  return { ...state, range, exitDate }
}

function priceHeadline(state, exchange) {
  if (state.status === 'ok') {
    return exchange.unit === '원'
      ? `${formatPrice(state.value, exchange)}원`
      : `${formatPrice(state.value, exchange)} ${exchange.unit}`
  }
  if (state.status === 'loading') return '불러오는 중…'
  if (state.status === 'missing') return '이 마켓에 없는 종목이에요'
  if (state.status === 'error') return state.code === 'rate' ? '요청 한도에 걸렸어요' : '시세를 못 불러왔어요'
  return '—'
}

function candleHint(state) {
  if (state.status === 'loading') return '일봉을 불러오는 중…'
  if (state.status === 'ok') {
    return state.source === 'bithumb'
      ? `${state.count}일치 빗썸 일봉 종가로 채웠어요. 업비트 시세와 조금 다를 수 있어요.`
      : `${state.count}일치 일봉 종가로 매수·매도 가격을 채웠어요. 직접 고쳐도 돼요.`
  }
  if (state.status === 'invalid') return '매도 날짜가 매수 날짜보다 앞서요.'
  if (state.status === 'empty') return '이 구간 일봉을 못 받았어요. 가격을 직접 넣어 주세요.'
  if (state.status === 'error') {
    return state.code === 'rate'
      ? '거래소가 일봉 요청을 잠시 막았어요. 가격을 직접 넣어도 계산돼요.'
      : '일봉을 못 받았어요. 가격을 직접 넣어도 계산돼요.'
  }
  return ''
}

export function Inputs({ params, onChange, onPick, onBlur }) {
  const exchange = exchanges[params.market] ?? exchanges.upbit
  const [query, setQuery] = useState('')
  const [markets, setMarkets] = useState([])
  const marketsAsked = useRef(false)
  const price = useLivePrice(params.market, params.coin, onPick)
  const candles = useDailyCandles(params, onPick)
  const holding = params.holding !== '0'
  const today = todayISO()

  useEffect(() => {
    marketsAsked.current = false
    setMarkets([])
  }, [params.market])

  // 업비트 한글 종목명은 검색을 처음 시작할 때 한 번만 받아 온다.
  useEffect(() => {
    if (params.market !== 'upbit' || marketsAsked.current || !query.trim()) return undefined
    marketsAsked.current = true
    let alive = true
    fetchKrwMarkets()
      .then((list) => { if (alive) setMarkets(list) })
      .catch(() => { if (alive) setMarkets([]) })
    return () => { alive = false }
  }, [query, params.market])

  const results = useMemo(() => searchCoins(query, markets), [query, markets])
  const ticker = query.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  const showTicker = ticker.length >= 2 && !results.some((coin) => coin.symbol === ticker)

  function chooseMarket(id) {
    if (id === params.market) return
    onPick({
      market: id,
      entry: '',
      manual: '',
      live: '',
      principal: String(exchanges[id].principal),
    })
  }

  function chooseCoin(coin) {
    onPick({ coin: coin.symbol, coinName: coin.ko ?? '', entry: '', manual: '', live: '' })
    setQuery('')
  }

  function toggleHolding() {
    onPick({ holding: holding ? '0' : '1', manual: '' })
  }

  return (
    <section className="input-panel hetje-form" aria-labelledby="hetje-input-title">
      <h2 id="hetje-input-title">어느 종목에 물렸제?</h2>
      <div className="hetje-seg" role="group" aria-label="거래소 선택">
        {Object.values(exchanges).map((item) => (
          <button
            key={item.id} type="button"
            aria-pressed={params.market === item.id}
            onClick={() => chooseMarket(item.id)}
          >
            {item.label}
            <em>{item.market}</em>
          </button>
        ))}
      </div>
      <div className="hetje-seg side" role="group" aria-label="포지션">
        <button
          type="button" className="long"
          aria-pressed={params.side !== 'short'}
          onClick={() => onPick('side', 'long')}
        >
          롱
          <em>매수</em>
        </button>
        <button
          type="button" className="short"
          aria-pressed={params.side === 'short'}
          onClick={() => onPick('side', 'short')}
        >
          숏
          <em>공매도</em>
        </button>
      </div>

      <div className="coin-search">
        <label className="time-field name-field">
          <span>종목 검색</span>
          <input
            type="text" value={query} placeholder="비트코인 또는 BTC"
            autoComplete="off" spellCheck={false}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        </label>
        <div className="coin-chips" role="group" aria-label="인기 종목">
          {quickCoins.map((symbol) => {
            const coin = markets.find((item) => item.symbol === symbol) ?? searchCoins(symbol, markets)[0]
            return (
              <button
                key={symbol} type="button" className="chip coin-chip"
                aria-pressed={params.coin === symbol}
                aria-label={coin?.ko ? `${symbol} ${coin.ko}` : symbol}
                title={coin?.ko || symbol}
                onClick={() => chooseCoin(coin ?? { symbol, ko: '' })}
              >
                <strong>{symbol}</strong>
                <span>{coin?.ko ?? ''}</span>
              </button>
            )
          })}
        </div>
        {query.trim() ? (
          <div className="coin-results" role="listbox" aria-label="종목 검색 결과">
            {results.map((coin) => (
              <button
                key={coin.symbol} type="button" className="coin-option" role="option"
                aria-selected={params.coin === coin.symbol}
                onClick={() => chooseCoin(coin)}
              >
                <strong>{coin.ko}</strong>
                <span className="mono">{coin.symbol}</span>
              </button>
            ))}
            {showTicker ? (
              <button
                type="button" className="coin-option" role="option" aria-selected={false}
                onClick={() => chooseCoin({ symbol: ticker, ko: '' })}
              >
                <strong>{ticker} 직접 조회</strong>
                <span className="mono">{exchange.market}</span>
              </button>
            ) : null}
            {!results.length && !showTicker ? <p className="coin-empty">검색 결과가 없어요.</p> : null}
          </div>
        ) : null}
      </div>

      <div className="hetje-price" role="status">
        <span>현재가</span>
        <strong>{priceHeadline(price, exchange)}</strong>
        <button
          type="button" className="hetje-refresh" onClick={price.reload}
          aria-label="현재가 새로고침" title="현재가 새로고침"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M12.6 8a4.7 4.7 0 1 1-1.5-3.4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M12.4 2.4v3.1H9.3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <small className="mono">
          {price.status === 'ok'
            ? `${kstClock(new Date(price.at))} 기준${price.source === 'bithumb' ? ' · 빗썸 대체' : ''}`
            : priceSourceLabel(params.market)}
        </small>
      </div>
      {price.status === 'error' ? (
        <p className="price-hint">
          {price.code === 'rate'
            ? '업비트·빗썸 모두 잠시 요청을 제한했어요. 2분 뒤 다시 시도하고, 급하면 현재가를 직접 넣어 주세요.'
            : '시세를 못 받았어요. 새로고침하거나 현재가를 직접 넣어 주세요.'}
        </p>
      ) : null}
      {price.status === 'missing' ? (
        <p className="price-hint">
          이 종목은 {params.market === 'binance' ? '바이낸스 USDT' : '업비트·빗썸 KRW'} 마켓에 없어요.
          다른 거래소를 고르거나 현재가를 직접 넣어 주세요.
        </p>
      ) : null}

      <div className="time-grid hetje-dates">
        <label className="time-field date-field">
          <span>매수 날짜</span>
          <input
            type="date" name="buyDate" value={params.buyDate} max={today}
            onChange={onChange} onBlur={onBlur}
          />
        </label>
        <div className={`time-field date-field${holding ? ' is-off' : ''}`}>
          <span className="hetje-field-head">
            <span>매도 날짜</span>
            <button
              type="button" role="switch" className="hetje-switch"
              aria-checked={holding} aria-label="현재까지 보유 중"
              onClick={toggleHolding}
            >
              보유 중<i aria-hidden="true" />
            </button>
          </span>
          <input
            type="date" name="sellDate" aria-label="매도 날짜" value={holding ? today : params.sellDate}
            min={params.buyDate} max={today} disabled={holding}
            onChange={onChange} onBlur={onBlur}
          />
        </div>
      </div>
      <p className={`candle-hint${candles.status === 'error' || candles.status === 'invalid' ? ' warn' : ''}`}>
        {candleHint(candles)}
      </p>

      <div className="time-grid hetje-dates">
        <NumberField
          name="entry" label={`매수 가격 · ${exchange.market}`} value={params.entry}
          min={0} max={1000000000000} step="any" unit={exchange.unit} onChange={onChange} onBlur={onBlur}
        />
        <NumberField
          name="manual" label={holding ? '현재가 직접 입력 (선택)' : `매도 가격 · ${exchange.market}`}
          value={params.manual} min={0} max={1000000000000} step="any"
          unit={exchange.unit} onChange={onChange} onBlur={onBlur}
        />
      </div>

      <div className="hetje-lev">
        <span className="hetje-lev-label">레버리지</span>
        <div className="hetje-pills" role="group" aria-label="레버리지">
          {leverageOptions.map((option) => (
            <button
              key={option} type="button" className="hetje-pill"
              aria-pressed={Number(params.lev) === option}
              onClick={() => onPick('lev', String(option))}
            >
              {option}x
            </button>
          ))}
        </div>
      </div>
      <div className="time-grid hetje-dates hetje-lev-fields">
        <NumberField
          name="lev" label="직접 입력" value={params.lev} min={1} max={maxLeverage} step={1}
          unit="배" onChange={onChange} onBlur={onBlur}
        />
        <NumberField
          name="principal" label="투자 원금" value={params.principal}
          min={exchange.minPrincipal} max={exchange.maxPrincipal} step={exchange.step}
          unit={exchange.market === 'KRW' ? '원' : 'USDT'} onChange={onChange} onBlur={onBlur}
        />
      </div>
      <label className="time-field name-field">
        <span>닉네임 <span className="optional">선택</span></span>
        <input
          type="text" name="rider" value={params.rider} maxLength={16}
          placeholder="@sukkuppi 또는 닉네임" autoComplete="off" spellCheck={false}
          onChange={onChange} onBlur={onBlur}
        />
      </label>
    </section>
  )
}

function HetjeChart({ plan }) {
  const candles = cachedCandles(plan.chartKey)
  const chart = useMemo(() => hetjeChart(plan, candles), [plan, candles])
  const width = 320
  const height = 136
  const top = 17
  const bottom = height - 15
  const toX = (x) => 6 + x * (width - 12)
  const toY = (y) => top + y * (bottom - top)
  const line = chart.points.map((point, index) => `${index ? 'L' : 'M'}${toX(point.x).toFixed(1)},${toY(point.y).toFixed(1)}`).join(' ')
  const area = `${line} L${toX(1).toFixed(1)},${bottom} L${toX(0).toFixed(1)},${bottom} Z`
  const stroke = chart.up ? '#00e58f' : '#ff5c5c'
  const buyY = toY(chart.buy.y)
  const sellY = toY(chart.sell.y)
  const liqY = chart.liq ? toY(chart.liq.y) : null
  // 숏은 청산선이 매수 지점 위에 그려져 매수 라벨과 겹친다. 그때는 청산가를 오른쪽에 붙인다.
  const liqRight = Boolean(chart.liq) && chart.liq.y < chart.buy.y
  const buyLabelY = buyY - 8 < top + 8 ? buyY + 16 : buyY - 8
  const sellLabelY = sellY - 8 < top + 8 ? sellY + 16 : sellY - 8

  return (
    <div className="hetje-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${plan.name} 가격 추이`}>
        <defs>
          <linearGradient id="hetje-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#hetje-fill)" />
        {liqY !== null ? (
          <>
            <line
              x1="2" x2={width - 2} y1={liqY} y2={liqY}
              stroke="#ff4d4d" strokeWidth="1" strokeDasharray="4 3" opacity="0.9"
            />
            <text
              x={liqRight ? width - 3 : 3} y={Math.min(bottom + 10, liqY + 11)}
              textAnchor={liqRight ? 'end' : 'start'} className="hetje-chart-liq"
            >
              청산가 {formatPrice(chart.liq.price, plan.exchange)}
            </text>
          </>
        ) : null}
        <path d={line} fill="none" stroke={stroke} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={toX(0)} cy={buyY} r="3.2" fill="#59a6ff" stroke="#050506" strokeWidth="1.4" />
        <circle cx={toX(1)} cy={sellY} r="3.2" fill={stroke} stroke="#050506" strokeWidth="1.4" />
        <text x="3" y={buyLabelY} className="hetje-chart-tag">매수 {dateShort(chart.buy.date)}</text>
        <text x={width - 3} y={sellLabelY} textAnchor="end" className="hetje-chart-tag">매도 {dateShort(chart.sell.date)}</text>
      </svg>
      {chart.synthetic ? (
        <p className="hetje-chart-note">일봉을 못 받아 매수가 → 매도가 직선으로 그렸어요.</p>
      ) : null}
    </div>
  )
}

export function Result({ params, onPick }) {
  const plan = hetjePlan(params)
  if (!plan.ready) return <p className="hetje-wait" role="status">{plan.waiting}</p>
  const badge = badgeFor(plan.grade.id)
  const message = messageFor(plan.tier, params.seed)
  const up = !plan.liquidated && plan.rate >= 0
  const rateText = plan.liquidated ? '−100.0%' : formatPercent(plan.rate)
  return (
    <div className="hetje-result">
      <article className="hetje-card" aria-label="했제와 그랬제 판독 결과">
        <header className="hetje-head">
          <p className="hetje-no"><span className="mono">NO.08</span><i aria-hidden="true">/</i>했제와 그랬제</p>
          <p className="hetje-pair">
            <strong>{plan.symbol} / {plan.exchange.market}</strong>
            <em className={`hetje-side ${plan.side}`}>{plan.side === 'long' ? 'LONG' : 'SHORT'} {plan.lev}x</em>
          </p>
          <p className={`hetje-rate ${up ? 'up' : 'down'}${rateText.length > 7 ? ' long' : ''}`}>
            {rateText}
          </p>
          <p className="hetje-pnl">
            {plan.liquidated
              ? `원금 전액 손실 · 평가금 ${formatMoneyTickUnit(0, plan.exchange)}`
              : `${formatMoneyExact(plan.pnl, plan.exchange)} ${plan.pnl > 0 ? '수익' : plan.pnl < 0 ? '손실' : '본전'} · 평가금 ${formatMoneyTickUnit(plan.value, plan.exchange)}`}
          </p>
        </header>
        <div className="hetje-badge">
          <img
            src={badge.src} alt={`${plan.grade.label} 등급 배지`}
            style={{ clipPath: hexClipPath(badge.hex) }}
          />
          <strong className={`tone-${plan.grade.tone}`}>{plan.grade.label}</strong>
        </div>
        <HetjeChart plan={plan} />
        <dl className="hetje-summary">
          <div>
            <dt>매수 {dateLabel(plan.buyDate)}</dt>
            <dd>{formatPrice(plan.entry, plan.exchange)}{plan.exchange.market === 'KRW' ? '원' : ''}</dd>
          </div>
          <div>
            <dt>매도 {dateLabel(plan.exitDate)}</dt>
            <dd>{formatPrice(plan.current, plan.exchange)}{plan.exchange.market === 'KRW' ? '원' : ''}</dd>
          </div>
          <div>
            <dt>원금 → 평가금</dt>
            <dd>{formatMoneyTick(plan.principal, plan.exchange)} → {formatMoneyTick(plan.value, plan.exchange)}</dd>
          </div>
        </dl>
        <blockquote className="hetje-quote">“{message}”</blockquote>
        <footer className="hetje-foot">
          <span>판독소 · pandokso.pages.dev</span>
          <span>{plan.rider ? `@${plan.rider.replace(/^@/, '')}` : '@sukkuppi'}</span>
        </footer>
      </article>
      <div className="hetje-toolbar">
        <span className={`pill ${plan.verdict.level}`}>{plan.verdict.label}</span>
        <p>{plan.verdict.text}</p>
        <button
          type="button" className="reroll"
          onClick={() => onPick('seed', String(Number(params.seed || 0) + 1))}
        >
          멘트 다시 뽑기 ⟳
        </button>
      </div>
    </div>
  )
}

export function Plan({ params }) {
  const plan = hetjePlan(params)
  if (!plan.ready) return null
  const room = Math.max(0, Math.min(100, plan.liqDistance * 100))
  return (
    <section className="plan" aria-labelledby="hetje-plan-title">
      <div className="plan-head">
        <div className="plan-mark" aria-hidden="true">⇅</div>
        <div>
          <h2 id="hetje-plan-title">청산까지 남은 여유</h2>
          <p>
            {plan.liqDistance <= 0
              ? '이미 청산선을 넘었어요. 이 자리에서 끝났제'
              : plan.liqPrice
                ? `현재가에서 ${room.toFixed(1)}%만 더 가면 청산이에요`
                : '1배는 청산가가 사실상 0원이라 여유가 100%예요'}
          </p>
        </div>
      </div>
      <div className={`hetje-bar ${plan.tier}`} role="img" aria-label={`청산까지 여유 ${room.toFixed(0)}%`}>
        <i style={{ width: `${Math.max(room, 2)}%` }} />
      </div>
      <div className="debt-legend mono">
        <span>매수 {formatPrice(plan.entry, plan.exchange)}</span>
        <span>청산 {plan.liqPrice ? formatPrice(plan.liqPrice, plan.exchange) : '—'}</span>
      </div>
      <p className="hetje-real">체감 환산 · {plan.real.text}</p>
      <p className="field-label">가격이 이렇게 움직이면</p>
      <RowList rows={plan.scenarios} />
      <p className="plan-note">
        유지증거금·수수료·펀딩비·슬리피지를 뺀 단순 계산이에요. 실제 거래소의 청산가는 조금 더 가까울 수 있습니다.
        투자 권유가 아니에요.
      </p>
    </section>
  )
}
