// 거래소 공개 시세. API 키 없이 읽기만 하고, 실패해도 화면은 수동 입력으로 계속 쓸 수 있다.
const UPBIT = 'https://api.upbit.com'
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

export async function fetchUpbitPrice(symbol, signal) {
  const res = await fetch(`${UPBIT}/v1/ticker?markets=KRW-${encodeURIComponent(symbol)}`, { signal })
  if (res.status === 404) return null
  if (!res.ok) throw httpError('업비트', res.status)
  const data = await res.json()
  const row = Array.isArray(data) ? data[0] : null
  const price = Number(row?.trade_price)
  return Number.isFinite(price) && price > 0 ? price : null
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

// 한글 종목명 검색을 넓히려고 업비트 KRW 목록을 한 번만 받아 둔다.
// 요청이 막히면 기본 목록만으로 검색하고, 10분 동안은 다시 시도하지 않는다.
export async function fetchUpbitMarkets(signal) {
  if (marketCache.list.length && Date.now() - marketCache.at < marketTtl) return marketCache.list
  if (marketCache.failedAt && Date.now() - marketCache.failedAt < failTtl) return []
  if (marketCache.pending) return marketCache.pending
  const pending = (async () => {
    const res = await fetch(`${UPBIT}/v1/market/all?isDetails=false`, { signal })
    if (!res.ok) throw httpError('업비트 종목', res.status)
    const data = await res.json()
    if (!Array.isArray(data)) throw new Error('업비트 종목 목록이 비었어요')
    const list = data
      .filter((item) => String(item.market).startsWith('KRW-'))
      .map((item) => ({ symbol: String(item.market).slice(4), ko: item.korean_name, en: item.english_name }))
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

export function priceSourceLabel(market) {
  return market === 'binance' ? '바이낸스 USDT' : '업비트 KRW'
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
