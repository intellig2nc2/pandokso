import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cachedCandles, candleKey, chipPrice, closeOn, coinCatalog, dateLabel, dateRange, dateShort, daysBetween,
  defaultBuyDate, exchanges, formatMoney, formatMoneyExact, formatMoneyTick, formatPercent, formatPrice,
  gradeOf, gradeSteps, hetjeChart, hetjePlan, hetjeQuery, isDateText, messageFor, messagePools, normalizeHetje,
  parsePrice, quickCoins, realWorld, rememberCandles, restoreHetje, searchCoins, shiftDate, tierLabels,
  todayISO,
} from '../src/calculators/hetje.js'

const now = new Date('2026-12-08T03:00:00Z') // KST 2026-12-08 12:00
const binance = (patch) => ({
  market: 'binance', coin: 'ETH', side: 'long', entry: '100', live: '110', lev: '10', principal: '1000', ...patch,
})

test('롱 레버리지 손익은 기초 등락률 × 배수로 계산한다', () => {
  const plan = hetjePlan(binance(), { now })
  assert.equal(plan.ready, true)
  assert.equal(plan.base, 0.1)
  assert.equal(plan.rate, 1)
  assert.equal(plan.pnl, 1000)
  assert.equal(plan.value, 2000)
  assert.equal(plan.liquidated, false)
  assert.equal(plan.liqPrice, 90)
  assert.equal(plan.tier, 'moon')
  assert.equal(plan.grade.label, '고래')
  assert.equal(formatPercent(plan.rate), '+100.0%')
  assert.equal(plan.headline, '+1,000 USDT 수익 · 평가금 2,000 USDT')
})

test('숏은 가격이 내리면 이득이고 오르면 청산된다', () => {
  const win = hetjePlan(binance({ side: 'short', live: '90', lev: '5' }), { now })
  assert.equal(win.rate, 0.5)
  assert.equal(win.pnl, 500)
  assert.equal(win.value, 1500)
  assert.equal(win.tier, 'gain')
  assert.equal(win.grade.label, '고래')
  assert.equal(win.liqPrice, 120)

  const blown = hetjePlan(binance({ side: 'short', live: '110' }), { now })
  assert.equal(blown.liquidated, true)
  assert.equal(blown.rate, -1)
  assert.equal(blown.pnl, -1000)
  assert.equal(blown.value, 0)
  assert.equal(blown.liqPrice, 110)
  assert.equal(blown.tier, 'liq')
  assert.equal(blown.grade.label, '인간지표')
})

test('레버리지 손익률이 -100% 이하면 청산 엔딩이다', () => {
  const at = hetjePlan(binance({ live: '90' }), { now })
  assert.equal(at.liquidated, true)
  assert.equal(at.value, 0)
  assert.equal(at.rate, -1)
  assert.match(at.headline, /청산/)

  const past = hetjePlan(binance({ live: '89' }), { now })
  assert.equal(past.liquidated, true)
  assert.equal(past.pnl, -1000)
  assert.equal(past.value, 0)
})

test('수익률 구간은 대박·수익·본전·손실·청산 다섯 가지다', () => {
  const rateOf = (live) => hetjePlan(binance({ live }), { now })
  assert.equal(rateOf('110').tier, 'moon') // +100%
  assert.equal(rateOf('109.9').tier, 'gain')
  assert.equal(rateOf('100.2').tier, 'gain')
  assert.equal(rateOf('100.1').tier, 'flat')
  assert.equal(rateOf('99.9').tier, 'flat')
  assert.equal(rateOf('99.7').tier, 'loss')
  assert.equal(rateOf('90').tier, 'liq')
  for (const tier of ['moon', 'gain', 'flat', 'loss', 'liq']) {
    assert.ok(tierLabels[tier], tier)
  }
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
  const half = hetjePlan(binance({ live: '95' }), { now })
  assert.equal(half.rate, -0.5)
  assert.equal(half.grade.label, '인간지표')
  assert.equal(half.tier, 'loss')

  const beast = hetjePlan(binance({ live: '101.5' }), { now })
  assert.equal(beast.grade.label, '야수')

  assert.equal(hetjePlan(binance({ live: '105' }), { now }).grade.label, '고래')
  assert.equal(hetjePlan(binance({ live: '115' }), { now }).grade.label, '세력')
})

test('현재가는 직접 입력이 실시간 시세보다 우선한다', () => {
  const plan = hetjePlan(binance({ manual: '104' }), { now })
  assert.equal(plan.current, 104)
  assert.equal(plan.rate, 0.4)
  assert.equal(plan.grade.label, '야수')

  const live = hetjePlan(binance(), { now, live: 120 })
  assert.equal(live.current, 110)
})

test('매도 날짜로 닫은 거래는 매도가로 계산하고 현재 시세를 쓰지 않는다', () => {
  const closed = hetjePlan(binance({
    holding: '0', buyDate: '2026-11-10', sellDate: '2026-11-25', manual: '130', live: '99',
  }), { now })
  assert.equal(closed.holding, false)
  assert.equal(closed.current, 130)
  assert.equal(closed.exitDate, '2026-11-25')
  assert.equal(closed.rate, 3)
  assert.equal(closed.tier, 'moon')

  const noSell = hetjePlan(binance({ holding: '0', buyDate: '2026-11-10', sellDate: '2026-11-25', manual: '' }), { now })
  assert.equal(noSell.ready, false)
  assert.match(noSell.waiting, /매도/)
})

test('보유 중이면 매도일은 오늘이 된다', () => {
  const plan = hetjePlan(binance({ holding: '1', buyDate: '2026-11-20' }), { now })
  assert.equal(plan.holding, true)
  assert.equal(plan.exitDate, '2026-12-08')
  assert.equal(plan.chartKey, 'binance:ETH:2026-11-20:2026-12-08')
})

test('값이 모자라면 계산하지 않고 안내만 한다', () => {
  const noEntry = hetjePlan(binance({ entry: '' }), { now })
  assert.equal(noEntry.ready, false)
  assert.match(noEntry.waiting, /매수/)

  const noPrice = hetjePlan(binance({ live: '', manual: '' }), { now })
  assert.equal(noPrice.ready, false)
  assert.match(noPrice.waiting, /현재가/)
})

test('레버리지·원금은 마켓 범위로 정리된다', () => {
  const upbit = normalizeHetje({ market: 'upbit', lev: '0', principal: '1' }, now)
  assert.equal(upbit.lev, '1')
  assert.equal(upbit.principal, '10000')

  const high = normalizeHetje({ market: 'binance', lev: '1000', principal: '99999999' }, now)
  assert.equal(high.lev, '100')
  assert.equal(high.principal, '1000000')

  const fallback = normalizeHetje({ market: 'nope', coin: 'eth!' }, now)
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

test('입력 칸 가격은 통화 규모에 맞게 반올림한다', () => {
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

test('가격 시나리오는 매수 가격 대비 이동으로 보여 준다', () => {
  const plan = hetjePlan(binance(), { now })
  assert.equal(plan.scenarios.length, 5)
  const up = plan.scenarios.find((row) => row.when === '+10%')
  assert.equal(up.label, formatPrice(110, exchanges.binance))
  assert.equal(up.mark, '+100.0%')
  assert.equal(plan.scenarios.find((row) => row.when === '현재').mark, '0.0%')

  const risky = hetjePlan(binance({ lev: '20' }), { now })
  assert.equal(risky.scenarios.find((row) => row.when === '−5%').mark, '청산 💀')
})

test('멘트는 다섯 구간 모두 했제·그랬제 말투고 동화 드립이 없다', () => {
  const bans = ['과자', '빵가루', '마녀', '오븐', '숲', '헨젤', '그레텔']
  for (const tier of ['moon', 'gain', 'flat', 'loss', 'liq']) {
    const pool = messagePools[tier]
    assert.ok(pool.length >= 8, tier)
    for (const message of pool) {
      assert.match(message, /했제|그랬제/, message)
      for (const ban of bans) assert.ok(!message.includes(ban), `${tier}: ${message}`)
    }
  }
  assert.equal(messageFor('moon', 0), messagePools.moon[0])
  assert.equal(messageFor('moon', messagePools.moon.length), messagePools.moon[0])
  assert.equal(messageFor('gain', 1), messagePools.gain[1])
  assert.equal(messageFor('nope', 0), messagePools.gain[0])
})

test('금액·가격 표기는 마켓 통화를 따른다', () => {
  assert.equal(formatMoney(1234567, exchanges.upbit), '1,234,567원')
  assert.equal(formatMoney(1234.5, exchanges.binance), '1,234.5 USDT')
  assert.equal(formatPrice(63620000, exchanges.upbit), '63,620,000')
  assert.equal(formatPrice(0.00001234, exchanges.binance), '0.000012')
  assert.equal(formatPercent(-0.345), '−34.5%')
  assert.equal(formatMoneyExact(1050000, exchanges.upbit), '+1,050,000원')
  assert.equal(formatMoneyExact(-120000, exchanges.upbit), '−120,000원')
  assert.equal(formatMoneyTick(1000000, exchanges.upbit), '100만')
  assert.equal(formatMoneyTick(2050000, exchanges.upbit), '205만')
  assert.equal(formatMoneyTick(205350000, exchanges.upbit), '2.05억')
})

test('날짜는 한국 시간 기준 YYYY-MM-DD로 다룬다', () => {
  assert.equal(todayISO(now), '2026-12-08')
  assert.equal(todayISO(new Date('2026-12-08T16:30:00Z')), '2026-12-09')
  assert.equal(defaultBuyDate(now), '2026-11-08')
  assert.equal(shiftDate('2026-11-30', 1), '2026-12-01')
  assert.equal(shiftDate('2026-03-01', -1), '2026-02-28')
  assert.equal(daysBetween('2026-11-20', '2026-12-08'), 18)
  assert.equal(dateLabel('2026-11-20'), '2026.11.20')
  assert.equal(dateShort('2026-11-20'), '11.20')
  assert.equal(isDateText('2026-02-30'), true)  // 형식 검사
  assert.equal(isDateText('2026-13-01'), false)
  assert.equal(isDateText('12/08'), false)

  assert.deepEqual(dateRange({ buyDate: '2026-11-20', holding: '1' }, now), {
    from: '2026-11-20', to: '2026-12-08', days: 18, valid: true,
  })
  assert.deepEqual(dateRange({ buyDate: '2026-11-20', sellDate: '2026-11-25', holding: '0' }, now), {
    from: '2026-11-20', to: '2026-11-25', days: 5, valid: true,
  })
  assert.equal(dateRange({ buyDate: '2026-12-01', sellDate: '2026-11-25', holding: '0' }, now).valid, false)
})

test('일봉에서 그날 종가를 찾고, 없으면 이전 종가를 쓴다', () => {
  const list = [
    { date: '2026-11-20', close: 100 },
    { date: '2026-11-21', close: 104 },
    { date: '2026-11-24', close: 99 },
  ]
  assert.equal(closeOn(list, '2026-11-21'), 104)
  assert.equal(closeOn(list, '2026-11-23'), 104)
  assert.equal(closeOn(list, '2026-10-01'), 100)
  assert.equal(closeOn([], '2026-11-21'), 0)
})

test('차트는 일봉을 0~1 좌표로 줄이고 청산선을 함께 계산한다', () => {
  const plan = hetjePlan(binance({ entry: '100', live: '130', lev: '10', buyDate: '2026-11-20' }), { now })
  const candles = [
    { date: '2026-11-20', close: 100 },
    { date: '2026-11-25', close: 112 },
    { date: '2026-12-01', close: 121 },
    { date: '2026-12-08', close: 130 },
  ]
  const chart = hetjeChart(plan, candles)
  assert.equal(chart.synthetic, false)
  assert.equal(chart.points.length, 4)
  assert.equal(chart.points[0].x, 0)
  assert.equal(chart.points[3].x, 1)
  for (const point of chart.points) {
    assert.ok(point.y >= 0 && point.y <= 1)
    assert.ok(point.x >= 0 && point.x <= 1)
  }
  assert.equal(chart.points[0].y, chart.buy.y)
  assert.ok(chart.buy.y > chart.sell.y)  // 가격이 올랐으니 매도 지점이 더 위
  assert.ok(chart.liq)
  assert.ok(chart.liq.y > chart.sell.y)
  assert.equal(chart.up, true)

  const fallback = hetjeChart(plan, [])
  assert.equal(fallback.synthetic, true)
  assert.equal(fallback.points.length, 2)
  assert.equal(fallback.points[0].price, 100)
  assert.equal(fallback.points[1].price, 130)

  const down = hetjeChart(hetjePlan(binance({ entry: '130', live: '100', lev: '3' }), { now }), [])
  assert.equal(down.up, false)
})

test('차트는 점이 많으면 60개로 줄인다', () => {
  const plan = hetjePlan(binance({ entry: '100', live: '120', buyDate: '2025-12-08' }), { now })
  const candles = Array.from({ length: 240 }, (_, index) => ({
    date: shiftDate('2025-04-12', index),
    close: 100 + index * 0.1,
  }))
  const chart = hetjeChart(plan, candles)
  assert.equal(chart.points.length, 60)
  assert.equal(chart.points[0].x, 0)
  assert.equal(chart.points[59].x, 1)
})

test('일봉은 페이지 안 캐시에 남겨 스토리 그림이 같은 값을 쓴다', () => {
  const key = candleKey('upbit', 'BTC', '2026-11-20', '2026-12-08')
  assert.deepEqual(cachedCandles(key), [])
  rememberCandles(key, [{ date: '2026-11-20', close: 100 }])
  assert.equal(cachedCandles(key).length, 1)
  rememberCandles(key, [])
  assert.equal(cachedCandles(key).length, 1)
})

test('했제와 그랬제 쿼리는 매매일까지 그대로 복원된다', () => {
  const params = {
    market: 'binance', coin: 'eth', coinName: '이더리움', side: 'short',
    buyDate: '2026-11-10', sellDate: '2026-11-28', holding: '0',
    entry: '2,500.5', lev: '20', principal: '500', rider: ' @sukkuppi ', live: '2600', manual: '2700', seed: '3',
  }
  const query = hetjeQuery(params, now)
  const restored = restoreHetje('?' + query, now)
  assert.deepEqual(restored, normalizeHetje(params, now))
  assert.equal(hetjeQuery(restored, now), query)

  const fallback = restoreHetje('?hc=XXX&hl=0&hm=1', now)
  assert.equal(fallback.market, 'upbit')
  assert.equal(fallback.coin, 'XXX')
  assert.equal(fallback.lev, '1')
  assert.equal(fallback.principal, '10000')
  assert.equal(fallback.entry, '')
  assert.equal(fallback.seed, '0')
  assert.equal(fallback.holding, '1')
  assert.equal(fallback.buyDate, '2026-11-08')
  assert.equal(fallback.sellDate, '2026-12-08')
})

test('예전 공유 링크(날짜 없음)도 그대로 열린다', () => {
  const old = restoreHetje('?tool=hetje&hx=upbit&hc=BTC&hs=long&he=100000000&hl=20&hm=1000000&hv=110000000', now)
  assert.equal(old.coin, 'BTC')
  assert.equal(old.entry, '100000000')
  assert.equal(old.holding, '1')
  assert.equal(old.buyDate, '2026-11-08')
  const plan = hetjePlan({ ...old }, { now })
  assert.equal(plan.ready, true)
  assert.equal(plan.current, 110000000)
})
