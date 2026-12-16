import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  fetchKrwPrice, parseMarkets, parseTickerPrice, priceSourceLabel,
} from '../src/market.js'

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function withFetch(handler, run) {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, init) => {
    calls.push(String(url))
    return handler(String(url), init)
  }
  return Promise.resolve(run(calls)).finally(() => { globalThis.fetch = original })
}

test('거래소 시세 응답에서 가격만 꺼내고 잘못된 값은 버린다', () => {
  assert.equal(parseTickerPrice([{ trade_price: 60414000 }]), 60414000)
  assert.equal(parseTickerPrice({ trade_price: '125.5' }), 125.5)
  assert.equal(parseTickerPrice([{ trade_price: 0 }]), null)
  assert.equal(parseTickerPrice([{ trade_price: -1 }]), null)
  assert.equal(parseTickerPrice([]), null)
  assert.equal(parseTickerPrice(null), null)
})

test('KRW 종목 목록은 KRW 마켓만 남겨 종목명을 정리한다', () => {
  const list = parseMarkets([
    { market: 'BTC-BERA', korean_name: '베라체인', english_name: 'Berachain' },
    { market: 'KRW-BTC', korean_name: '비트코인', english_name: 'Bitcoin' },
    { market: 'KRW-ETH', korean_name: '이더리움', english_name: 'Ethereum' },
  ])
  assert.deepEqual(list, [
    { symbol: 'BTC', ko: '비트코인', en: 'Bitcoin' },
    { symbol: 'ETH', ko: '이더리움', en: 'Ethereum' },
  ])
  assert.deepEqual(parseMarkets(null), [])
})

test('업비트 시세가 되면 업비트에서 받는다', () => withFetch(
  (url) => (url.includes('upbit.com') ? jsonResponse([{ trade_price: 100 }]) : jsonResponse([{ trade_price: 99 }])),
  async (calls) => {
    const result = await fetchKrwPrice('BTC')
    assert.deepEqual(result, { price: 100, source: 'upbit' })
    assert.equal(calls.length, 1)
  },
))

test('업비트가 요청 한도(429)면 빗썸 KRW 시세로 대신 채운다', () => withFetch(
  (url) => {
    if (url.includes('upbit.com')) return jsonResponse({ error: { name: 'too_many_requests' } }, 429)
    return jsonResponse([{ market: 'KRW-BTC', trade_price: '60467000' }])
  },
  async (calls) => {
    const result = await fetchKrwPrice('BTC')
    assert.deepEqual(result, { price: 60467000, source: 'bithumb' })
    assert.equal(calls.length, 2)
    assert.match(calls[0], /api\.upbit\.com/)
    assert.match(calls[1], /api\.bithumb\.com/)
  },
))

test('업비트에 없는 종목(404)도 빗썸에서 한 번 더 찾는다', () => withFetch(
  (url) => {
    if (url.includes('upbit.com')) return jsonResponse({ error: { name: 'not_found' } }, 404)
    return jsonResponse([{ trade_price: 1234 }])
  },
  async () => {
    assert.deepEqual(await fetchKrwPrice('XYZ'), { price: 1234, source: 'bithumb' })
  },
))

test('업비트·빗썸 모두 한도에 걸리면 rate 오류로 알린다', () => withFetch(
  () => jsonResponse({}, 429),
  async () => {
    await assert.rejects(fetchKrwPrice('BTC'), (error) => {
      assert.equal(error.name, 'MarketError')
      assert.equal(error.code, 'rate')
      return true
    })
  },
))

test('두 거래소 모두 종목이 없으면 price 0과 none을 돌려준다', () => withFetch(
  () => jsonResponse({}, 404),
  async () => {
    assert.deepEqual(await fetchKrwPrice('NOPE'), { price: 0, source: 'none' })
  },
))

test('시세 출처 문구는 빗썸 대체일 때 바뀐다', () => {
  assert.equal(priceSourceLabel('upbit'), '업비트 KRW')
  assert.equal(priceSourceLabel('upbit', 'bithumb'), '빗썸 KRW 대체')
  assert.equal(priceSourceLabel('binance'), '바이낸스 USDT')
})
