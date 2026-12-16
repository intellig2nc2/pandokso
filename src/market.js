// 거래소 공개 시세. API 키 없이 읽기만 하고, 실패해도 화면은 수동 입력으로 계속 쓸 수 있다.
const UPBIT = 'https://api.upbit.com'
const BITHUMB = 'https://api.bithumb.com'
const BINANCE = 'https://data-api.binance.vision'
const marketTtl = 6 * 60 * 60 * 1000
const failTtl = 10 * 60 * 1000

let marketCache = { at: 0, list: [], pending: null, failedAt: 0 }

// 요청 한도(429)와 그 밖의 실패를 구분해 화면 문구를 고른다.
export class MarketError extends Error {
  constructor(message, code) {
    super(message)
    this.name = 'MarketError'
    this.code = code
  }
}

function httpError(path, status) {
  if (status === 429) return new MarketError(`${path} 요청 한도`, 'rate')
  return new MarketError(`${path} ${status}`, 'http')
}

export function parseTickerPrice(data) {
  const row = Array.isArray(data) ? data[0] : data
  const price = Number(row?.trade_price)
  return Number.isFinite(price) && price > 0 ? price : null
}

export async function fetchUpbitPrice(symbol, signal) {
  const res = await fetch(`${UPBIT}/v1/ticker?markets=KRW-${encodeURIComponent(symbol)}`, { signal })
  if (res.status === 404) return null
  if (!res.ok) throw httpError('업비트', res.status)
  return parseTickerPrice(await res.json())
}

// 빗썸 v1 시세는 업비트와 응답 모양(trade_price)이 같아 같은 파서를 쓴다.
export async function fetchBithumbPrice(symbol, signal) {
  const res = await fetch(`${BITHUMB}/v1/ticker?markets=KRW-${encodeURIComponent(symbol)}`, { signal })
  if (res.status === 404) return null
  if (!res.ok) throw httpError('빗썸', res.status)
  return parseTickerPrice(await res.json())
}

// 업비트 KRW 시세가 요청 한도·오류·미상장으로 비면 빗썸 KRW 시세로 대신 채운다.
// 어디서 받았는지(source) 함께 돌려줘 화면에서 출처를 밝힌다.
export async function fetchKrwPrice(symbol, signal) {
  let firstError = null
  try {
    const price = await fetchUpbitPrice(symbol, signal)
    if (price) return { price, source: 'upbit' }
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    firstError = error
  }
  try {
    const price = await fetchBithumbPrice(symbol, signal)
    if (price) return { price, source: 'bithumb' }
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    if (error?.code === 'rate' || firstError?.code === 'rate') throw new MarketError('시세 요청 한도', 'rate')
    throw firstError ?? error
  }
  // 업비트가 막혔는데 빗썸에도 없으면, 원래 오류(한도 등)를 그대로 알린다.
  if (firstError) throw firstError
  return { price: 0, source: 'none' }
}

export async function fetchBinancePrice(symbol, signal) {
  const res = await fetch(`${BINANCE}/api/v3/ticker/price?symbol=${encodeURIComponent(symbol)}USDT`, { signal })
  // 400은 USDT 마켓에 없는 티커다.
  if (res.status === 400) return null
  if (!res.ok) throw httpError('바이낸스', res.status)
  const data = await res.json()
  const price = Number(data?.price)
  return Number.isFinite(price) && price > 0 ? price : null
}

export function parseMarkets(data) {
  if (!Array.isArray(data)) return []
  return data
    .filter((item) => String(item?.market ?? '').startsWith('KRW-'))
    .map((item) => ({ symbol: String(item.market).slice(4), ko: item.korean_name, en: item.english_name }))
}

async function fetchMarketList(host, label, signal) {
  const res = await fetch(`${host}/v1/market/all?isDetails=false`, { signal })
  if (!res.ok) throw httpError(label, res.status)
  const list = parseMarkets(await res.json())
  if (!list.length) throw new Error(`${label} 목록이 비었어요`)
  return list
}

// 한글 종목명 검색을 넓히려고 KRW 목록을 한 번만 받아 둔다.
// 업비트가 막히면 빗썸 목록으로 대신하고, 둘 다 실패하면 기본 목록만으로 검색한다.
export async function fetchKrwMarkets(signal) {
  if (marketCache.list.length && Date.now() - marketCache.at < marketTtl) return marketCache.list
  if (marketCache.failedAt && Date.now() - marketCache.failedAt < failTtl) return []
  if (marketCache.pending) return marketCache.pending
  const pending = (async () => {
    let list = []
    try {
      list = await fetchMarketList(UPBIT, '업비트 종목', signal)
    } catch (error) {
      if (error?.name === 'AbortError') throw error
      list = await fetchMarketList(BITHUMB, '빗썸 종목', signal).catch(() => [])
    }
    if (!list.length) throw new Error('KRW 종목 목록이 비었어요')
    marketCache = { at: Date.now(), list, pending: null, failedAt: 0 }
    return list
  })().catch(() => {
    marketCache.pending = null
    marketCache.failedAt = Date.now()
    return []
  })
  marketCache.pending = pending
  return pending
}

// 이전 이름을 쓰는 화면이 있어도 그대로 동작하게 남겨 둔다.
export const fetchUpbitMarkets = fetchKrwMarkets

// ── 일봉 ────────────────────────────────────────────────
// 매수일~매도일 종가를 거래소 공개 캔들 API에서 받아 온다.
// 한 번에 받을 수 있는 봉 수가 정해져 있어, 구간이 길면 마지막 구간만 받고
// 매수일 종가만 따로 한 번 더 물어본다(최대 두 번 요청).
const DAY = 86400000

function shiftISO(iso, days) {
  const base = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(base.getTime())) return iso
  base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}

function diffDays(from, to) {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.max(0, Math.round((end - start) / DAY))
}

function tidyCandles(list) {
  const seen = new Map()
  for (const row of list) {
    if (row?.date && Number.isFinite(row.close) && row.close > 0) seen.set(row.date, row)
  }
  return [...seen.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)))
}

// 업비트·빗썸은 공개 일봉 API 모양이 같아 같은 함수로 읽는다.

async function fetchKrwCandles(host, label, symbol, from, to, signal) {
  const ask = async (endDate, count) => {
    const query = new URLSearchParams({
      market: `KRW-${symbol}`, count: String(count), to: `${shiftISO(endDate, 1)}T00:00:00`,
    })
    const res = await fetch(`${host}/v1/candles/days?${query}`, { signal })
    if (res.status === 404) return []
    if (!res.ok) throw httpError(`${label} 일봉`, res.status)
    const data = await res.json()
    if (!Array.isArray(data)) return []
    return data.map((row) => ({
      date: String(row.candle_date_time_kst ?? '').slice(0, 10),
      open: Number(row.opening_price),
      high: Number(row.high_price),
      low: Number(row.low_price),
      close: Number(row.trade_price),
    })).filter((row) => row.date && row.date <= to)
  }
  const days = diffDays(from, to)
  let list = tidyCandles(await ask(to, Math.min(200, days + 2)))
  // 구간이 200봉보다 길면 매수일 종가가 빠지므로 한 번 더 받아 앞에 붙인다.
  if (list.length && list[0].date > from) {
    const head = tidyCandles(await ask(from, 2)).filter((row) => row.date <= from)
    if (head.length) list = tidyCandles([...head, ...list])
  }
  return list
}

export function fetchUpbitCandles(symbol, from, to, signal) {
  return fetchKrwCandles(UPBIT, '업비트', symbol, from, to, signal)
}

export function fetchBithumbCandles(symbol, from, to, signal) {
  return fetchKrwCandles(BITHUMB, '빗썸', symbol, from, to, signal)
}

export async function fetchBinanceCandles(symbol, from, to, signal) {
  const ask = async (startDate, limit) => {
    const query = new URLSearchParams({
      symbol: `${symbol}USDT`,
      interval: '1d',
      startTime: String(Date.parse(`${startDate}T00:00:00Z`)),
      endTime: String(Date.parse(`${shiftISO(to, 1)}T00:00:00Z`) - 1),
      limit: String(limit),
    })
    const res = await fetch(`${BINANCE}/api/v3/klines?${query}`, { signal })
    if (res.status === 400) return []
    if (!res.ok) throw httpError('바이낸스 일봉', res.status)
    const data = await res.json()
    if (!Array.isArray(data)) return []
    return data.map((row) => ({
      date: new Date(Number(row[0])).toISOString().slice(0, 10),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
    })).filter((row) => row.date && row.date <= to)
  }
  const days = diffDays(from, to)
  let list = tidyCandles(await ask(from, Math.min(1000, days + 2)))
  if (list.length && list[0].date > from) {
    const head = tidyCandles(await ask(from, 1)).filter((row) => row.date <= from)
    if (head.length) list = tidyCandles([...head, ...list])
  }
  return list
}

// 업비트가 요청 한도로 막히면 빗썸 일봉으로 대신 채운다. 어디서 받았는지 함께 돌려준다.
export async function fetchCandles(market, symbol, from, to, signal) {
  if (market === 'binance') {
    const list = await fetchBinanceCandles(symbol, from, to, signal)
    return { list, source: list.length ? 'binance' : 'none' }
  }
  try {
    const list = await fetchUpbitCandles(symbol, from, to, signal)
    if (list.length) return { list, source: 'upbit' }
  } catch (error) {
    if (error?.name === 'AbortError') throw error
  }
  const list = await fetchBithumbCandles(symbol, from, to, signal).catch((error) => {
    if (error?.name === 'AbortError') throw error
    return []
  })
  return { list, source: list.length ? 'bithumb' : 'none' }
}

export function priceSourceLabel(market, source = '') {
  if (market === 'binance') return '바이낸스 USDT'
  if (source === 'bithumb') return '빗썸 KRW 대체'
  return '업비트 KRW'
}

export function kstClock(date) {
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).format(date)
  } catch {
    return ''
  }
}
