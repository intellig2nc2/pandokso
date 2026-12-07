import { clampNumber } from './time.js'

// 08 했제와 그랬제 — 롱·숏 레버리지 손익을 동화 패러디 멘트로 판독한다.
// 시세는 거래소 공개 API에서 읽고, 계산은 이 파일 안에서만 한다.

export const exchanges = {
  upbit: {
    id: 'upbit', label: '업비트', market: 'KRW', unit: '원',
    principal: 1_000_000, minPrincipal: 10_000, maxPrincipal: 1_000_000_000, step: 100_000,
    priceLabel: '업비트 KRW',
  },
  binance: {
    id: 'binance', label: '바이낸스', market: 'USDT', unit: 'USDT',
    principal: 1_000, minPrincipal: 10, maxPrincipal: 1_000_000, step: 100,
    priceLabel: '바이낸스 USDT',
  },
}

export const leverageOptions = [1, 3, 5, 10, 20, 50]
export const maxLeverage = 100
export const quickCoins = ['BTC', 'ETH', 'XRP', 'SOL', 'DOGE']

// 한글명 검색용 기본 목록. 업비트 전체 KRW 목록은 화면에서 따로 받아 보탠다.
export const coinCatalog = [
  { symbol: 'BTC', ko: '비트코인', en: 'Bitcoin' },
  { symbol: 'ETH', ko: '이더리움', en: 'Ethereum' },
  { symbol: 'XRP', ko: '리플', en: 'XRP' },
  { symbol: 'SOL', ko: '솔라나', en: 'Solana' },
  { symbol: 'DOGE', ko: '도지코인', en: 'Dogecoin' },
  { symbol: 'ADA', ko: '에이다', en: 'Cardano' },
  { symbol: 'AVAX', ko: '아발란체', en: 'Avalanche' },
  { symbol: 'TRX', ko: '트론', en: 'TRON' },
  { symbol: 'LINK', ko: '체인링크', en: 'Chainlink' },
  { symbol: 'DOT', ko: '폴카닷', en: 'Polkadot' },
  { symbol: 'BCH', ko: '비트코인캐시', en: 'Bitcoin Cash' },
  { symbol: 'ETC', ko: '이더리움클래식', en: 'Ethereum Classic' },
  { symbol: 'SUI', ko: '수이', en: 'Sui' },
  { symbol: 'APT', ko: '앱토스', en: 'Aptos' },
  { symbol: 'NEAR', ko: '니어프로토콜', en: 'NEAR Protocol' },
  { symbol: 'ATOM', ko: '코스모스', en: 'Cosmos' },
  { symbol: 'ALGO', ko: '알고랜드', en: 'Algorand' },
  { symbol: 'SHIB', ko: '시바이누', en: 'Shiba Inu' },
  { symbol: 'PEPE', ko: '페페', en: 'Pepe' },
  { symbol: 'WIF', ko: '도그위프햇', en: 'dogwifhat' },
  { symbol: 'BONK', ko: '봉크', en: 'Bonk' },
  { symbol: 'STX', ko: '스택스', en: 'Stacks' },
  { symbol: 'ARB', ko: '아비트럼', en: 'Arbitrum' },
  { symbol: 'OP', ko: '옵티미즘', en: 'Optimism' },
  { symbol: 'UNI', ko: '유니스왑', en: 'Uniswap' },
  { symbol: 'AAVE', ko: '에이브', en: 'Aave' },
  { symbol: 'SEI', ko: '세이', en: 'Sei' },
  { symbol: 'TIA', ko: '셀레스티아', en: 'Celestia' },
  { symbol: 'INJ', ko: '인젝티브', en: 'Injective' },
  { symbol: 'FIL', ko: '파일코인', en: 'Filecoin' },
  { symbol: 'HBAR', ko: '헤데라', en: 'Hedera' },
  { symbol: 'XLM', ko: '스텔라루멘', en: 'Stellar' },
  { symbol: 'EOS', ko: '이오스', en: 'EOS' },
  { symbol: 'SAND', ko: '샌드박스', en: 'The Sandbox' },
  { symbol: 'AXS', ko: '엑시인피니티', en: 'Axie Infinity' },
  { symbol: 'WLD', ko: '월드코인', en: 'Worldcoin' },
  { symbol: 'HYPE', ko: '하이퍼리퀴드', en: 'Hyperliquid' },
  { symbol: 'ONDO', ko: '온도파이낸스', en: 'Ondo' },
  { symbol: 'JUP', ko: '주피터', en: 'Jupiter' },
  { symbol: 'RENDER', ko: '렌더토큰', en: 'Render' },
]

export const defaultHetje = {
  market: 'upbit',
  coin: 'BTC',
  coinName: '',
  side: 'long',
  entry: '',
  lev: '10',
  principal: '1000000',
  rider: '',
  live: '',
  manual: '',
  seed: '0',
}

export function cleanSymbol(value) {
  const symbol = String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
  return symbol || 'BTC'
}

export function cleanRider(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 16)
}

// 쉼표가 섞인 입력도 받는다. 0 이하는 '값 없음'으로 본다.
export function parsePrice(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : 0
  if (typeof value !== 'string') return 0
  const number = Number(value.replace(/[,\s]/g, ''))
  return Number.isFinite(number) && number > 0 ? number : 0
}

function priceText(value) {
  const number = parsePrice(value)
  if (!number) return ''
  return String(Math.round(number * 1e8) / 1e8)
}

export function findCoin(symbol, extra = []) {
  const code = cleanSymbol(symbol)
  return extra.find((coin) => coin.symbol === code)
    ?? coinCatalog.find((coin) => coin.symbol === code)
    ?? { symbol: code, ko: code, en: '' }
}

// 한글명·영문명·티커를 모두 훑는다. 정확한 티커 → 티커 앞부분 → 한글명 순.
export function searchCoins(query, extra = []) {
  const pool = []
  const seen = new Set()
  for (const coin of [...extra, ...coinCatalog]) {
    if (!coin?.symbol || seen.has(coin.symbol)) continue
    seen.add(coin.symbol)
    pool.push(coin)
  }
  const text = String(query ?? '').trim().toLowerCase()
  if (!text) return pool.filter((coin) => quickCoins.includes(coin.symbol))
  const scored = []
  pool.forEach((coin, index) => {
    const symbol = coin.symbol.toLowerCase()
    const ko = String(coin.ko ?? '').toLowerCase()
    const en = String(coin.en ?? '').toLowerCase()
    let rank = -1
    if (symbol === text) rank = 0
    else if (symbol.startsWith(text)) rank = 1
    else if (ko === text) rank = 0
    else if (ko.startsWith(text)) rank = 1
    else if (ko.includes(text)) rank = 2
    else if (en.startsWith(text)) rank = 2
    else if (en.includes(text)) rank = 3
    if (rank >= 0) scored.push({ coin, rank, index })
  })
  return scored
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, 8)
    .map((row) => row.coin)
}

export function coinLabel(symbol, name = '', extra = []) {
  const clean = String(name ?? '').trim()
  if (clean) return clean
  return findCoin(symbol, extra).ko
}

export function formatNumber(value, digits = 0) {
  if (!Number.isFinite(value)) return '—'
  const fixed = digits > 0 ? Number(value.toFixed(digits)) : Math.round(value)
  const negative = fixed < 0
  const [whole, decimal] = String(Math.abs(fixed)).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${negative ? '−' : ''}${grouped}${decimal ? `.${decimal}` : ''}`
}

export function formatPrice(value, exchange = exchanges.upbit) {
  if (!Number.isFinite(value) || value <= 0) return '—'
  if (exchange.market === 'KRW') {
    if (value >= 1000) return formatNumber(value, 0)
    if (value >= 1) return formatNumber(value, 2)
    return formatNumber(value, 6)
  }
  if (value >= 1000) return formatNumber(value, 2)
  if (value >= 1) return formatNumber(value, 4)
  return formatNumber(value, 6)
}

export function formatMoney(value, exchange = exchanges.upbit) {
  if (!Number.isFinite(value)) return '—'
  if (exchange.market === 'KRW') return `${formatNumber(value, 0)}원`
  return `${formatNumber(value, 2)} USDT`
}

// 카드 문구용 짧은 금액. +34만 원 / −1,200 USDT.
export function formatMoneyShort(value, exchange = exchanges.upbit) {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '−' : value > 0 ? '+' : ''
  if (exchange.market === 'KRW') {
    if (abs >= 100000000) return `${sign}${formatNumber(abs / 100000000, 1)}억 원`
    if (abs >= 10000) return `${sign}${formatNumber(abs / 10000, abs >= 1000000 ? 0 : 1)}만 원`
    return `${sign}${formatNumber(abs, 0)}원`
  }
  if (abs >= 1000) return `${sign}${formatNumber(abs, 0)} USDT`
  return `${sign}${formatNumber(abs, 2)} USDT`
}

export function formatPercent(rate) {
  if (!Number.isFinite(rate)) return '—'
  const abs = Math.abs(rate) * 100
  const sign = rate < 0 ? '−' : rate > 0 ? '+' : ''
  return `${sign}${abs.toFixed(1)}%`
}

// 진입가 칩처럼 가격을 그대로 넣을 때 통화 규모에 맞게 반올림한다.
export function chipPrice(value) {
  if (!Number.isFinite(value) || value <= 0) return ''
  if (value >= 1000) return String(Math.round(value * 100) / 100)
  if (value >= 1) return String(Math.round(value * 10000) / 10000)
  return String(Math.round(value * 1e8) / 1e8)
}

// 손익을 국밥·치킨·치과·비행기표로 1줄 환산한다. (금액은 KRW 기준 참고값)
export const realUnits = [
  { id: 'gukbap', label: '국밥', krw: 9000, counter: '그릇' },
  { id: 'chicken', label: '치킨', krw: 23000, counter: '마리' },
  { id: 'dental', label: '치과 치료', krw: 150000, counter: '번' },
  { id: 'flight', label: '제주 왕복', krw: 160000, counter: '번' },
]

export function realWorld(krw) {
  const abs = Math.abs(Number(krw) || 0)
  // 두 단위 이상되는 가장 큰 단위를 고른다. 1개짜리보다 여러 개가 읽기 쉽다.
  let unit = realUnits[0]
  for (const candidate of realUnits) {
    if (abs / candidate.krw >= 2) unit = candidate
  }
  const count = Math.floor(abs / unit.krw)
  if (!count) return { unit, count: 0, text: '국밥 한 그릇값도 안 돼요' }
  return { unit, count, text: `${unit.label} ${count}${unit.counter}` }
}

// 손익 멘트 풀 — ~했제 / ~그랬제 사투리와 과자집·빵가루 드립.
export const messagePools = {
  gain: [
    '빵가루 뿌려 둔 보람은 있제. 과자집 지붕까지 올라갔어.',
    '이래서 했제. 마녀가 모르는 사이에 주머니가 불었어.',
    '그랬제, 숲은 무섭지만 길만 알면 이렇게 돼.',
    '과자집 창문 하나쯤은 살 수 있겠제. 지붕은 다음에.',
    '했제? 했제. 오늘은 내가 마녀 쪽이야.',
    '오븐 앞에서 안 구워지고 오히려 꺼냈제. 이게 롱의 맛이야.',
    '빵가루가 반짝이제. 이 길로 한 번 더 가 볼 만해.',
    '숲에서 제일 큰 나무에 올라갔제. 내려올 때가 문제지.',
  ],
  flat: [
    '본전이면 다행이제. 빵가루는 다 먹혔어도 길은 남았어.',
    '마녀 오븐 문 앞에서 한 발 물러섰제. 살아 나온 것만 해도.',
    '했제 그랬제 해 봤는데, 계좌가 그대로여서 다행이제.',
    '과자집 문은 못 열었제. 대신 손가락은 그대로 붙어 있어.',
    '숲을 한 바퀴 돌고 제자리로 왔제. 그랬제, 원래 그런 거야.',
    '빵가루가 새한테 다 먹혔제. 그래도 집은 찾았으니 된 거야.',
    '그랬제, 오늘은 안 잃은 걸로 치자. 그게 어디여.',
    '레버리지가 얌전했제. 얌전한 날엔 얌전하게 넘어가야 해.',
  ],
  loss: [
    '과자집은커녕 빵가루만 남았제. 그래도 숲은 안 잃었어.',
    '마녀가 지붕을 먼저 먹어 버렸제. 그랬제, 늘 그런 거야.',
    '레버리지가 빵가루를 다 먹었제. 다음엔 손에 쥐고 가자.',
    '했제... 그랬제. 오븐 문이 조금 열렸다가 닫혔어.',
    '과자집 담장까지 갔다가 손가락만 냄새 맡고 왔제.',
    '숲이 생각보다 깊었제. 빵가루를 좀 아껴 둘 걸 그랬어.',
    '마녀가 웃으면서 손가락을 만져 봤제. 다행히 아직 내 손가락이야.',
    '그랬제. 레버리지 높은 날은 빵가루도 잘 안 남더라.',
  ],
  liq: [
    '💀 청산이제. 빵가루도 없고 집도 없고, 숲에 혼자 남았제.',
    '오븐 문 닫혔제. 그랬제... 마녀가 웃고 있어.',
    '했제, 그랬제. 이번엔 길이 아니라 계좌가 사라졌제.',
    '손가락 대신 계좌를 맡겼제. 마녀가 잘 챙겨 먹었어.',
    '과자집 지붕에 손대다가 오븐으로 직행했제. 그랬제.',
    '빵가루를 따라갔더니 마녀 집이 아니라 청산 창구였제.',
    '했제. 레버리지는 빵가루가 아니라 폭탄이었제.',
    '숲에 불이 났제. 그랬제, 100배는 원래 이래.',
  ],
}

export const tierLabels = {
  gain: { level: 'safe', label: '수익', text: '빵가루가 살아 돌아왔어요. 레버리지 손익은 그대로 실현된다고 보고 계산했어요.' },
  flat: { level: 'safe', label: '본전', text: '원금 근처예요. 수수료와 펀딩비까지 넣으면 조금 마이너스가 될 수 있어요.' },
  loss: { level: 'warn', label: '손실', text: '원금 일부가 날아갔어요. 레버리지는 하락도 같은 배수로 키웁니다.' },
  liq: { level: 'alert', label: '청산', text: '원금 전액을 잃었어요. 유지증거금을 뺀 단순 계산이라 실제 청산가는 조금 다를 수 있어요.' },
}

export function messageCount(tier) {
  return (messagePools[tier] ?? messagePools.gain).length
}

export function messageFor(tier, seed = 0) {
  const pool = messagePools[tier] ?? messagePools.gain
  const index = Math.abs(Math.floor(Number(seed) || 0)) % pool.length
  return pool[index]
}

export function resultTier(rate, liquidated = false) {
  if (liquidated) return 'liq'
  if (rate >= 0.02) return 'gain'
  if (rate <= -0.02) return 'loss'
  return 'flat'
}

// 수익률 등급 — 청산·손실부터 신까지 일곱 단계.
// 하락 구간은 '이하'까지, 상승 구간은 '미만'까지 묶는다.
export const gradeSteps = [
  { id: 'human', label: '인간지표', max: -0.5, inclusive: true, tone: 'alert', note: '오븐에 들어갔제. 반대로 했다면 다들 벌었을 자리야.' },
  { id: 'ant', label: '개미', max: -0.15, inclusive: true, tone: 'warn', note: '손가락만 냄새 맡고 왔제. 빵가루는 다음에.' },
  { id: 'citizen', label: '소시민', max: 0.15, inclusive: false, tone: 'safe', note: '숲을 한 바퀴 돌고 제자리로 왔제. 그랬제, 원래 그런 거야.' },
  { id: 'beast', label: '야수', max: 0.5, inclusive: false, tone: 'safe', note: '빵가루가 제법 불었제. 이 정도면 길은 찾은 거야.' },
  { id: 'whale', label: '고래', max: 1.5, inclusive: false, tone: 'safe', note: '과자집 하나는 살 수 있겠제. 지붕은 다음에.' },
  { id: 'force', label: '세력', max: 5, inclusive: false, tone: 'safe', note: '숲이 내 편이 됐제. 마녀도 눈치를 보더라.' },
  { id: 'god', label: '신', max: Infinity, inclusive: false, tone: 'safe', note: '마녀가 오히려 도망갔제. 이건 뭐라 해야 할지 모르겠어.' },
]

export function gradeOf(rate) {
  const value = Number.isFinite(rate) ? rate : 0
  return gradeSteps.find((step) => (step.inclusive ? value <= step.max : value < step.max))
    ?? gradeSteps[gradeSteps.length - 1]
}

function signedRows(plan) {
  return [
    { label: '기초 등락률', value: formatPercent(plan.base), tone: plan.base < 0 ? 'alert' : undefined },
    { label: `레버리지 손익률 ${plan.lev}배`, value: formatPercent(plan.rate), tone: plan.rate < 0 ? 'alert' : 'safe' },
    { label: '손익 금액', value: formatMoneyShort(plan.pnl, plan.exchange), tone: plan.pnl < 0 ? 'alert' : 'safe' },
    { label: '평가금', value: formatMoney(plan.value, plan.exchange) },
    { label: '추정 청산가', value: plan.liqPrice ? formatPrice(plan.liqPrice, plan.exchange) : '—' },
    { label: '체감 환산', value: plan.real.text },
  ]
}

function scenarioRows(plan) {
  const moves = [0.1, 0.05, 0, -0.05, -0.1]
  return moves.map((move) => {
    const price = plan.entry * (1 + move)
    const rate = move * plan.lev * (plan.side === 'long' ? 1 : -1)
    const out = rate <= -1
    return {
      key: `${move}`,
      when: move === 0 ? '현재' : `${move > 0 ? '+' : '−'}${Math.round(Math.abs(move) * 100)}%`,
      label: formatPrice(price, plan.exchange),
      text: move === 0 ? ' 지금 가격' : ' 진입가 대비',
      mark: out ? '청산 💀' : formatPercent(rate),
      tone: out || rate < 0 ? 'alert' : 'safe',
    }
  })
}

export function hetjePlan(params = {}, context = {}, extra = []) {
  const normalized = normalizeHetje(params)
  const exchange = exchanges[normalized.market]
  const lev = Number(normalized.lev)
  const principal = Number(normalized.principal)
  const entry = parsePrice(normalized.entry)
  const live = parsePrice(normalized.live) || parsePrice(context.live)
  const current = parsePrice(normalized.manual) || live
  const symbol = normalized.coin
  const name = coinLabel(symbol, normalized.coinName, extra)
  const side = normalized.side

  const base = { ...normalized, exchange, symbol, name, lev, principal, entry, current, live }

  if (!entry) {
    return { ...base, ready: false, waiting: '매수(진입) 가격을 넣으면 판독을 시작해요.' }
  }
  if (!current) {
    return { ...base, ready: false, waiting: '현재가를 불러오는 중이에요. 시세가 안 뜨면 현재가를 직접 넣어 주세요.' }
  }

  const raw = (side === 'long' ? current - entry : entry - current) / entry
  const leveraged = raw * lev
  const liquidated = leveraged <= -1
  const rate = liquidated ? -1 : leveraged
  const pnl = principal * rate
  const value = liquidated ? 0 : Math.max(0, principal + pnl)
  const liqPrice = lev > 1
    ? Number((side === 'long' ? entry * (1 - 1 / lev) : entry * (1 + 1 / lev)).toPrecision(12))
    : null
  const liqDistance = liqPrice
    ? side === 'long' ? (current - liqPrice) / current : (liqPrice - current) / current
    : 0

  const tier = resultTier(rate, liquidated)
  const grade = gradeOf(rate)
  const usdtKrw = clampNumber(context.usdtKrw, 500, 5000, 1400)
  const pnlKrw = exchange.market === 'KRW' ? pnl : pnl * usdtKrw
  const real = realWorld(pnlKrw)
  const sideLabel = side === 'long' ? '롱' : '숏'

  const headline = liquidated
    ? `💀 청산 — ${name} ${sideLabel} ${lev}배가 오븐에 들어갔제`
    : tier === 'gain'
      ? `${formatMoneyShort(pnl, exchange)} 벌었제 · 평가금 ${formatMoneyShort(value, exchange).replace('+', '')}`
      : tier === 'loss'
        ? `${formatMoneyShort(pnl, exchange)} 잃었제 · 평가금 ${formatMoneyShort(value, exchange).replace('+', '')}`
        : `본전 — 숲에서 길만 잃었제`

  const plan = {
    ...base,
    ready: true,
    waiting: '',
    baseReturn: raw,
    base: raw,
    leveraged,
    rate,
    pnl,
    value,
    liquidated,
    liqPrice,
    liqDistance,
    tier,
    grade,
    verdict: tierLabels[tier],
    headline,
    sideLabel,
    real,
    usdtKrw,
  }

  return {
    ...plan,
    rows: signedRows(plan),
    scenarios: scenarioRows(plan),
  }
}

export function normalizeHetje(params = {}) {
  const market = exchanges[params.market] ? params.market : defaultHetje.market
  const exchange = exchanges[market]
  return {
    market,
    coin: cleanSymbol(params.coin),
    coinName: String(params.coinName ?? '').trim().slice(0, 20),
    side: params.side === 'short' ? 'short' : 'long',
    entry: priceText(params.entry),
    lev: String(Math.round(clampNumber(params.lev, 1, maxLeverage, Number(defaultHetje.lev)))),
    principal: String(clampNumber(
      params.principal,
      exchange.minPrincipal,
      exchange.maxPrincipal,
      exchange.principal,
    )),
    rider: cleanRider(params.rider),
    live: priceText(params.live),
    manual: priceText(params.manual),
    seed: String(Math.round(clampNumber(params.seed, 0, 9999, 0))),
  }
}

const keys = {
  market: 'hx', coin: 'hc', coinName: 'hn', side: 'hs', entry: 'he',
  lev: 'hl', principal: 'hm', rider: 'hr', live: 'hv', manual: 'hu', seed: 'hg',
}

export function hetjeQuery(params = {}) {
  const normalized = normalizeHetje(params)
  const pairs = ['tool=hetje', `hx=${normalized.market}`, `hc=${normalized.coin}`]
  if (normalized.coinName) pairs.push(`hn=${encodeURIComponent(normalized.coinName)}`)
  pairs.push(`hs=${normalized.side}`, `he=${normalized.entry}`, `hl=${normalized.lev}`, `hm=${normalized.principal}`)
  if (normalized.rider) pairs.push(`hr=${encodeURIComponent(normalized.rider)}`)
  if (normalized.live) pairs.push(`hv=${normalized.live}`)
  if (normalized.manual) pairs.push(`hu=${normalized.manual}`)
  pairs.push(`hg=${normalized.seed}`)
  return pairs.join('&')
}

export function restoreHetje(search) {
  const query = new URLSearchParams(search)
  const market = exchanges[query.get(keys.market)] ? query.get(keys.market) : defaultHetje.market
  return normalizeHetje({
    market,
    coin: query.get(keys.coin) ?? defaultHetje.coin,
    coinName: query.get(keys.coinName) ?? '',
    side: query.get(keys.side) ?? defaultHetje.side,
    entry: query.get(keys.entry) ?? '',
    lev: query.get(keys.lev) ?? defaultHetje.lev,
    principal: query.get(keys.principal) ?? exchanges[market].principal,
    rider: query.get(keys.rider) ?? '',
    live: query.get(keys.live) ?? '',
    manual: query.get(keys.manual) ?? '',
    seed: query.get(keys.seed) ?? '0',
  })
}
