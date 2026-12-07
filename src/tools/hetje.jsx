import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  chipPrice, exchanges, formatMoneyShort, formatPercent, formatPrice, hetjePlan, leverageOptions,
  maxLeverage, messageFor, quickCoins, searchCoins,
} from '../calculators/hetje.js'
import { fetchBinancePrice, fetchUpbitMarkets, fetchUpbitPrice, kstClock, priceSourceLabel } from '../market.js'
import { NumberField } from '../ui/fields.jsx'
import { Readout, RowList } from '../ui/Readout.jsx'
import { StoryFrame } from '../ui/StoryFrame.jsx'

// 30초에 한 번 다시 읽되, 거래소가 요청 한도(429)로 막으면 2분 쉰 뒤에 다시 시도한다.
// 실패해도 수동 입력으로 계속 계산할 수 있다.
function useLivePrice(market, coin, onLive) {
  const [state, setState] = useState({ status: 'idle', value: 0, at: 0, code: '' })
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
    setState({ status: 'loading', value: 0, at: 0, code: '' })
    const load = async () => {
      if (Date.now() < cooldownRef.current) return
      try {
        const value = market === 'binance'
          ? await fetchBinancePrice(coin, controller.signal)
          : await fetchUpbitPrice(coin, controller.signal)
        if (!alive) return
        if (!value) {
          setState({ status: 'missing', value: 0, at: Date.now(), code: '' })
          return
        }
        setState({ status: 'ok', value, at: Date.now(), code: '' })
        cooldownRef.current = 0
        const text = String(value)
        if (text !== sentRef.current) {
          sentRef.current = text
          liveRef.current('live', text)
        }
      } catch (error) {
        if (!alive || error?.name === 'AbortError') return
        if (error?.code === 'rate') cooldownRef.current = Date.now() + 120_000
        setState({ status: 'error', value: 0, at: Date.now(), code: error?.code ?? '' })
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

function priceHeadline(state, exchange) {
  if (state.status === 'ok') return `${formatPrice(state.value, exchange)} ${exchange.unit}`
  if (state.status === 'loading') return '불러오는 중…'
  if (state.status === 'missing') return '이 마켓에 없는 종목이에요'
  if (state.status === 'error') return state.code === 'rate' ? '요청 한도에 걸렸어요' : '시세를 못 불러왔어요'
  return '—'
}

export function Inputs({ params, onChange, onPick, onBlur }) {
  const exchange = exchanges[params.market] ?? exchanges.upbit
  const [query, setQuery] = useState('')
  const [markets, setMarkets] = useState([])
  const marketsAsked = useRef(false)
  const price = useLivePrice(params.market, params.coin, onPick)

  useEffect(() => {
    marketsAsked.current = false
    setMarkets([])
  }, [params.market])

  // 업비트 한글 종목명은 검색을 처음 시작할 때 한 번만 받아 온다.
  useEffect(() => {
    if (params.market !== 'upbit' || marketsAsked.current || !query.trim()) return undefined
    marketsAsked.current = true
    let alive = true
    fetchUpbitMarkets()
      .then((list) => { if (alive) setMarkets(list) })
      .catch(() => { if (alive) setMarkets([]) })
    return () => { alive = false }
  }, [query, params.market])

  // 비어 있는 진입가는 처음 뜬 현재가로 채워 준다.
  useEffect(() => {
    if (params.entry || !price.value) return
    onPick('entry', String(price.value))
  }, [price.value])

  const results = useMemo(() => searchCoins(query, markets), [query, markets])
  const ticker = query.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  const showTicker = ticker.length >= 2 && !results.some((coin) => coin.symbol === ticker)
  const entryPresets = price.value
    ? [
      { label: '현재가', value: price.value },
      { label: '+5%', value: price.value * 1.05 },
      { label: '−5%', value: price.value * 0.95 },
      { label: '−10%', value: price.value * 0.9 },
    ]
    : []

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

  return (
    <section className="input-panel" aria-labelledby="hetje-input-title">
      <h2 id="hetje-input-title">어느 숲에서 놀까요?</h2>
      <div className="choice-row cols-2" role="group" aria-label="거래소 선택">
        {Object.values(exchanges).map((item) => (
          <button
            key={item.id} type="button" className="chip choice"
            aria-pressed={params.market === item.id}
            onClick={() => chooseMarket(item.id)}
          >
            <strong>{item.label}</strong>
            <span>{item.market} 마켓</span>
          </button>
        ))}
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

      <div className="price-bar">
        <div className="price-now">
          <span className="field-label">현재가 · {priceSourceLabel(params.market)}</span>
          <strong>{priceHeadline(price, exchange)}</strong>
          <small className="mono">
            {price.status === 'ok' ? `${kstClock(new Date(price.at))} 기준 · 30초마다 갱신` : '공개 시세 API'}
          </small>
        </div>
        <button type="button" className="price-refresh" onClick={price.reload}>새로고침</button>
      </div>
      {price.status === 'error' ? (
        <p className="price-hint">
          {price.code === 'rate'
            ? '거래소가 잠시 요청을 제한했어요. 2분 뒤 다시 시도하고, 급하면 현재가를 직접 넣어 주세요.'
            : '시세를 못 받았어요. 새로고침하거나 현재가를 직접 넣어 주세요.'}
        </p>
      ) : null}
      {price.status === 'missing' ? (
        <p className="price-hint">
          이 종목은 {params.market === 'binance' ? '바이낸스 USDT' : '업비트 KRW'} 마켓에 없어요.
          다른 거래소를 고르거나 현재가를 직접 넣어 주세요.
        </p>
      ) : null}

      <div className="time-grid one">
        <NumberField
          name="manual" label="현재가 직접 입력 (선택)" value={params.manual}
          min={0} max={1000000000000} step="any" unit={exchange.unit} onChange={onChange} onBlur={onBlur}
        />
      </div>

      <div className="choice-row cols-2" role="group" aria-label="포지션">
        <button
          type="button" className="chip choice side long"
          aria-pressed={params.side !== 'short'}
          onClick={() => onPick('side', 'long')}
        >
          <strong>롱</strong>
          <span>매수 · 오르면 이득</span>
        </button>
        <button
          type="button" className="chip choice side short"
          aria-pressed={params.side === 'short'}
          onClick={() => onPick('side', 'short')}
        >
          <strong>숏</strong>
          <span>공매도 · 내리면 이득</span>
        </button>
      </div>

      <div className="time-grid one">
        <NumberField
          name="entry" label={`매수(진입) 가격 · ${exchange.market}`} value={params.entry}
          min={0} max={1000000000000} step="any" unit={exchange.unit} onChange={onChange} onBlur={onBlur}
        />
      </div>
      {entryPresets.length ? (
        <div className="coin-chips entry-chips" role="group" aria-label="진입가 빠른 선택">
          {entryPresets.map((preset) => (
            <button
              key={preset.label} type="button" className="chip coin-chip"
              onClick={() => onPick('entry', chipPrice(preset.value))}
            >
              <strong>{preset.label}</strong>
              <span>{formatPrice(preset.value, exchange)}</span>
            </button>
          ))}
        </div>
      ) : null}

      <p className="field-label">레버리지</p>
      <div className="coin-chips lev-chips" role="group" aria-label="레버리지">
        {leverageOptions.map((option) => (
          <button
            key={option} type="button" className="chip coin-chip"
            aria-pressed={Number(params.lev) === option}
            onClick={() => onPick('lev', String(option))}
          >
            <strong>{option}x</strong>
          </button>
        ))}
      </div>
      <div className="time-grid">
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
        <span>탑승자 이름 / 아이디 <span className="optional">선택</span></span>
        <input
          type="text" name="rider" value={params.rider} maxLength={16}
          placeholder="@sukkuppi 또는 닉네임" autoComplete="off" spellCheck={false}
          onChange={onChange} onBlur={onBlur}
        />
      </label>
    </section>
  )
}

export function Result({ params, onPick }) {
  const plan = hetjePlan(params)
  if (!plan.ready) return <p className="empty-ticket" role="status">{plan.waiting}</p>
  const message = messageFor(plan.tier, params.seed)
  return (
    <Readout
      tag="했제와 그랬제"
      badge={`${plan.sideLabel} ${plan.lev}x`}
      kicker={`${plan.name} · ${plan.sideLabel} ${plan.lev}배 · ${plan.exchange.market}`}
      value={plan.liquidated ? '💀 −100.0%' : formatPercent(plan.rate)}
      valueNote={`진입 ${formatPrice(plan.entry, plan.exchange)} → 현재 ${formatPrice(plan.current, plan.exchange)} ${plan.exchange.unit}`}
      sub={plan.headline}
      rows={plan.rows}
      verdict={plan.verdict}
      stamp={{ label: 'HETJE', value: '08' }}
    >
      <div className="hetje-grade">
        <span className="grade-tag mono">등급</span>
        <strong className={`grade-name tone-${plan.grade.tone}`}>{plan.grade.label}</strong>
        <small>{plan.grade.note}</small>
      </div>
      <div className={`hetje-note ${plan.tier}`}>
        <p>{message}</p>
        <button
          type="button" className="reroll"
          onClick={() => onPick('seed', String(Number(params.seed || 0) + 1))}
        >
          멘트 다시 뽑기 ⟳
        </button>
      </div>
      {plan.rider ? <p className="rider-line mono">탑승자 {plan.rider}</p> : null}
    </Readout>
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
          <h2 id="hetje-plan-title">청산까지 남은 빵가루</h2>
          <p>
            {plan.liqDistance <= 0
              ? '이미 청산선을 넘었어요. 오븐 문이 닫혔제'
              : plan.liqPrice
                ? `현재가에서 ${room.toFixed(1)}%만 더 가면 오븐 문이 열려요`
                : '1배는 청산가가 사실상 0원이라 여유가 100%예요'}
          </p>
        </div>
      </div>
      <div className={`hetje-bar ${plan.tier}`} role="img" aria-label={`청산까지 여유 ${room.toFixed(0)}%`}>
        <i style={{ width: `${Math.max(room, 2)}%` }} />
      </div>
      <div className="debt-legend mono">
        <span>진입 {formatPrice(plan.entry, plan.exchange)}</span>
        <span>청산 {plan.liqPrice ? formatPrice(plan.liqPrice, plan.exchange) : '—'}</span>
      </div>
      <p className="field-label">가격이 이렇게 움직이면</p>
      <RowList rows={plan.scenarios} />
      <p className="plan-note">
        유지증거금·수수료·펀딩비·슬리피지를 뺀 단순 계산이에요. 실제 거래소의 청산가는 조금 더 가까울 수 있습니다.
        투자 권유가 아니에요.
      </p>
    </section>
  )
}

export function Story({ params, meta }) {
  const plan = hetjePlan(params)
  if (!plan.ready) {
    return <StoryFrame meta={meta} kicker="했제와 그랬제" value="—" sub="시세를 불러오는 중이에요" foot="참고용 생활 계산기" />
  }
  return (
    <StoryFrame
      meta={meta}
      kicker={`${plan.name} · ${plan.sideLabel} ${plan.lev}배 · ${plan.grade.label}`}
      value={formatPercent(plan.rate)}
      sub={plan.headline}
      rows={[
        { label: '등급', value: plan.grade.label },
        { label: '진입가', value: formatPrice(plan.entry, plan.exchange) },
        { label: '현재가', value: formatPrice(plan.current, plan.exchange) },
        { label: '손익', value: formatMoneyShort(plan.pnl, plan.exchange) },
        ...(plan.rider ? [{ label: '탑승자', value: plan.rider }] : []),
      ]}
      foot={messageFor(plan.tier, params.seed)}
    />
  )
}
