import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  chipPrice, coinCatalog, exchanges, formatMoney, formatPercent, formatPrice, gradeOf, gradeSteps, hetjePlan, hetjeQuery,
  messageFor, messagePools, normalizeHetje, parsePrice, quickCoins, realWorld, restoreHetje, searchCoins,
} from '../src/calculators/hetje.js'

const binance = (patch) => ({
  market: 'binance', coin: 'ETH', side: 'long', entry: '100', live: '110', lev: '10', principal: '1000', ...patch,
})

test('롱 레버리지 손익은 기초 등락률 × 배수로 계산한다', () => {
  const plan = hetjePlan(binance())
  assert.equal(plan.ready, true)
  assert.equal(plan.base, 0.1)
  assert.equal(plan.rate, 1)
  assert.equal(plan.pnl, 1000)
  assert.equal(plan.value, 2000)
  assert.equal(plan.liquidated, false)
  assert.equal(plan.liqPrice, 90)
  assert.equal(plan.tier, 'gain')
  assert.equal(plan.grade.label, '고래')
  assert.equal(formatPercent(plan.rate), '+100.0%')
})

test('숏은 가격이 내리면 이득이고 오르면 청산된다', () => {
  const win = hetjePlan(binance({ side: 'short', live: '90', lev: '5' }))
  assert.equal(win.rate, 0.5)
  assert.equal(win.pnl, 500)
  assert.equal(win.value, 1500)
  assert.equal(win.grade.label, '고래')
  assert.equal(win.liqPrice, 120)

  const blown = hetjePlan(binance({ side: 'short', live: '110' }))
  assert.equal(blown.liquidated, true)
  assert.equal(blown.rate, -1)
  assert.equal(blown.pnl, -1000)
  assert.equal(blown.value, 0)
  assert.equal(blown.liqPrice, 110)
  assert.equal(blown.tier, 'liq')
  assert.equal(blown.grade.label, '인간지표')
})

test('레버리지 손익률이 -100% 이하면 청산 엔딩이다', () => {
  const at = hetjePlan(binance({ live: '90' }))
  assert.equal(at.liquidated, true)
  assert.equal(at.value, 0)
  assert.equal(at.rate, -100 / 100)
  assert.match(at.headline, /청산/)

  const past = hetjePlan(binance({ live: '89' }))
  assert.equal(past.liquidated, true)
  assert.equal(past.pnl, -1000)
  assert.equal(past.value, 0)
})

test('등급은 수익률 구간마다 한 단계씩 올라간다', () => {
  assert.deepEqual(gradeSteps.map((step) => step.label), ['인간지표', '개미', '소시민', '야수', '고래', '세력', '신'])
  assert.equal(gradeOf(-1).label, '인간지표')
  assert.equal(gradeOf(-0.5).label, '인간지표')
  assert.equal(gradeOf(-0.4999).label, '개미')
  assert.equal(gradeOf(-0.15).label, '개미')
  assert.equal(gradeOf(-0.1499).label, '소시민')
  assert.equal(gradeOf(0).label, '소시민')
  assert.equal(gradeOf(0.1499).label, '소시민')
  assert.equal(gradeOf(0.15).label, '야수')
  assert.equal(gradeOf(0.4999).label, '야수')
  assert.equal(gradeOf(0.5).label, '고래')
  assert.equal(gradeOf(1.4999).label, '고래')
  assert.equal(gradeOf(1.5).label, '세력')
  assert.equal(gradeOf(4.9999).label, '세력')
  assert.equal(gradeOf(5).label, '신')
  assert.equal(gradeOf(12).label, '신')
})

test('등급 경계는 계산 결과에도 그대로 붙는다', () => {
  // 10배 롱에서 진입가 대비 -5% → -50.0% → 인간지표
  const half = hetjePlan(binance({ live: '95' }))
  assert.equal(half.rate, -0.5)
  assert.equal(half.grade.label, '인간지표')
  assert.equal(half.tier, 'loss')

  // +1.5% → 15.0% → 야수
  const beast = hetjePlan(binance({ live: '101.5' }))
  assert.equal(beast.grade.label, '야수')

  // +50% 이상 → 고래, +150% 이상 → 세력
  assert.equal(hetjePlan(binance({ live: '105' })).grade.label, '고래')
  assert.equal(hetjePlan(binance({ live: '115' })).grade.label, '세력')
})

test('현재가는 직접 입력이 실시간 시세보다 우선한다', () => {
  const plan = hetjePlan(binance({ manual: '104' }))
  assert.equal(plan.current, 104)
  assert.equal(plan.rate, 0.4)
  assert.equal(plan.grade.label, '야수')

  const live = hetjePlan(binance(), { live: 120 })
  assert.equal(live.current, 110)
})

test('값이 모자라면 계산하지 않고 안내만 한다', () => {
  const noEntry = hetjePlan(binance({ entry: '' }))
  assert.equal(noEntry.ready, false)
  assert.match(noEntry.waiting, /진입/)

  const noPrice = hetjePlan(binance({ live: '', manual: '' }))
  assert.equal(noPrice.ready, false)
  assert.match(noPrice.waiting, /현재가/)
})

test('레버리지·원금은 마켓 범위로 정리된다', () => {
  const upbit = normalizeHetje({ market: 'upbit', lev: '0', principal: '1' })
  assert.equal(upbit.lev, '1')
  assert.equal(upbit.principal, '10000')

  const high = normalizeHetje({ market: 'binance', lev: '1000', principal: '99999999' })
  assert.equal(high.lev, '100')
  assert.equal(high.principal, '1000000')

  const fallback = normalizeHetje({ market: 'nope', coin: 'eth!' })
  assert.equal(fallback.market, 'upbit')
  assert.equal(fallback.coin, 'ETH')
  assert.equal(fallback.principal, String(exchanges.upbit.principal))
})

test('가격 입력은 쉼표와 공백을 받아들인다', () => {
  assert.equal(parsePrice(' 63,620,000 '), 63620000)
  assert.equal(parsePrice('0.00001234'), 0.00001234)
  assert.equal(parsePrice(''), 0)
  assert.equal(parsePrice('abc'), 0)
  assert.equal(parsePrice(-5), 0)
})

test('진입가 칩은 통화 규모에 맞게 반올림한다', () => {
  assert.equal(chipPrice(44228.029), '44228.03')
  assert.equal(chipPrice(60932350), '60932350')
  assert.equal(chipPrice(0.12345678), '0.12345678')
  assert.equal(chipPrice(0), '')
})

test('한글명과 티커 모두로 종목을 찾는다', () => {
  assert.equal(searchCoins('비트코인')[0].symbol, 'BTC')
  assert.equal(searchCoins('btc')[0].symbol, 'BTC')
  assert.equal(searchCoins('이더')[0].symbol, 'ETH')
  assert.equal(searchCoins('solana')[0].symbol, 'SOL')
  assert.deepEqual(searchCoins('').map((coin) => coin.symbol), quickCoins)
  assert.equal(coinCatalog.find((coin) => coin.symbol === 'BTC').ko, '비트코인')

  // 업비트 KRW 목록에서 받아 온 종목도 검색에 보탠다
  const extra = [{ symbol: 'PENGU', ko: '펏지펭귄', en: 'Pudgy Penguins' }]
  assert.equal(searchCoins('펭귄', extra)[0].symbol, 'PENGU')
  assert.equal(searchCoins('펏지펭귄', extra)[0].symbol, 'PENGU')
})

test('손익은 국밥·치킨·치과·비행기표로 환산한다', () => {
  assert.equal(realWorld(9000 * 3).text, '국밥 3그릇')
  assert.equal(realWorld(-23000 * 2).text, '치킨 2마리')
  assert.equal(realWorld(150000).text, '치킨 6마리')
  assert.equal(realWorld(150000 * 2).text, '치과 치료 2번')
  assert.equal(realWorld(160000 * 4).text, '제주 왕복 4번')
  assert.equal(realWorld(0).count, 0)
  assert.match(realWorld(0).text, /국밥 한 그릇/)
})

test('가격 시나리오는 진입가 대비 이동으로 보여 준다', () => {
  const plan = hetjePlan(binance())
  assert.equal(plan.scenarios.length, 5)
  const up = plan.scenarios.find((row) => row.when === '+10%')
  assert.equal(up.label, formatPrice(110, exchanges.binance))
  assert.equal(up.mark, '+100.0%')
  assert.equal(plan.scenarios.find((row) => row.when === '현재').mark, '0.0%')

  const risky = hetjePlan(binance({ lev: '20' }))
  assert.equal(risky.scenarios.find((row) => row.when === '−5%').mark, '청산 💀')
})

test('멘트 풀은 등급별로 넉넉하고 했제·그랬제 말투를 지킨다', () => {
  for (const tier of ['gain', 'flat', 'loss', 'liq']) {
    const pool = messagePools[tier]
    assert.ok(pool.length >= 6, tier)
    for (const message of pool) assert.match(message, /제/)
  }
  assert.equal(messageFor('gain', 0), messagePools.gain[0])
  assert.equal(messageFor('gain', messagePools.gain.length), messagePools.gain[0])
  assert.equal(messageFor('gain', 1), messagePools.gain[1])
  assert.equal(messageFor('nope', 0), messagePools.gain[0])
})

test('금액·가격 표기는 마켓 통화를 따른다', () => {
  assert.equal(formatMoney(1234567, exchanges.upbit), '1,234,567원')
  assert.equal(formatMoney(1234.5, exchanges.binance), '1,234.5 USDT')
  assert.equal(formatPrice(63620000, exchanges.upbit), '63,620,000')
  assert.equal(formatPrice(0.00001234, exchanges.binance), '0.000012')
  assert.equal(formatPercent(-0.345), '−34.5%')
})

test('했제와 그랬제 쿼리는 그대로 복원된다', () => {
  const params = {
    market: 'binance', coin: 'eth', coinName: '이더리움', side: 'short',
    entry: '2,500.5', lev: '20', principal: '500', rider: ' @sukkuppi ', live: '2600', manual: '', seed: '3',
  }
  const query = hetjeQuery(params)
  const restored = restoreHetje('?' + query)
  assert.deepEqual(restored, normalizeHetje(params))
  assert.equal(hetjeQuery(restored), query)

  const fallback = restoreHetje('?hc=XXX&hl=0&hm=1')
  assert.equal(fallback.market, 'upbit')
  assert.equal(fallback.coin, 'XXX')
  assert.equal(fallback.lev, '1')
  assert.equal(fallback.principal, '10000')
  assert.equal(fallback.entry, '')
  assert.equal(fallback.seed, '0')
})
