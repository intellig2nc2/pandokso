// 거래소 공개 시세. API 키 없이 읽기만 하고, 실패해도 화면은 수동 입력으로 계속 쓸 수 있다.
const UPBIT = 'https://api.upbit.com'
const BINANCE = 'https://data-api.binance.vision'
const marketTtl = 6 * 60 * 60 * 1000

let marketCache = { at: 0, list: [], pending: null }

export async function fetchUpbitPrice(symbol, signal) {
  const res = await fetch(`${UPBIT}/v1/ticker?markets=KRW-${encodeURIComponent(symbol)}`, { signal })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`upbit ${res.status}`)
  const data = await res.json()
  const row = Array.isArray(data) ? data[0] : null
  const price = Number(row?.trade_price)
  return Number.isFinite(price) && price > 0 ? price : null
}

export async function fetchBinancePrice(symbol, signal) {
  const res = await fetch(`${BINANCE}/api/v3/ticker/price?symbol=${encodeURIComponent(symbol)}USDT`, { signal })
  // 400은 USDT 마켓에 없는 티커다.
  if (res.status === 400) return null
  if (!res.ok) throw new Error(`binance ${res.status}`)
  const data = await res.json()
  const price = Number(data?.price)
  return Number.isFinite(price) && price > 0 ? price : null
}

export async function fetchUpbitMarkets(signal) {
  if (marketCache.list.length && Date.now() - marketCache.at < marketTtl) return marketCache.list
  if (marketCache.pending) return marketCache.pending
  const pending = (async () => {
    const res = await fetch(`${UPBIT}/v1/market/all?isDetails=false`, { signal })
    if (!res.ok) throw new Error(`upbit markets ${res.status}`)
    const data = await res.json()
    if (!Array.isArray(data)) throw new Error('upbit markets empty')
    const list = data
      .filter((item) => String(item.market).startsWith('KRW-'))
      .map((item) => ({ symbol: String(item.market).slice(4), ko: item.korean_name, en: item.english_name }))
    marketCache = { at: Date.now(), list, pending: null }
    return list
  })().catch((error) => {
    marketCache.pending = null
    throw error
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
