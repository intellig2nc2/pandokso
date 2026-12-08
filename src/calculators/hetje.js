import { clampNumber } from './time.js'

// 08 했제와 그랬제 — 코인 롱·숏 레버리지 손익을 매매일 기준으로 판독한다.
// 이름만 헨젤과 그레텔에서 빌려 온 패러디라 동화 드립은 쓰지 않고, 코인판 말투로만 간다.
// 시세·일봉은 거래소 공개 API에서 읽고, 계산은 이 파일 안에서만 한다.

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
  buyDate: '',
  sellDate: '',
  holding: '1',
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

// 손익 한 줄: +1,050,000원 / −120,000원.
export function formatMoneyExact(value, exchange = exchanges.upbit) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  const body = exchange.market === 'KRW'
    ? `${formatNumber(Math.abs(number), 0)}원`
    : `${formatNumber(Math.abs(number), 2)} USDT`
  return `${number < 0 ? '−' : number > 0 ? '+' : ''}${body}`
}

// 원금 → 평가금처럼 좁은 칸에 쓰는 금액. 100만 / 2.05억 / 1,200.
export function formatMoneyTick(value, exchange = exchanges.upbit) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  const abs = Math.abs(number)
  const sign = number < 0 ? '−' : ''
  if (exchange.market !== 'KRW') return `${sign}${formatNumber(abs, abs >= 1000 ? 0 : 2)}`
  if (abs >= 100000000) return `${sign}${formatNumber(abs / 100000000, 2)}억`
  if (abs >= 10000) return `${sign}${formatNumber(abs / 10000, abs >= 1000000 ? 0 : 1)}만`
  return `${sign}${formatNumber(abs, 0)}`
}

// 원금·평가금 한 줄에 단위까지 붙인다. (KRW는 '원'을 생략하고, USDT는 붙인다)
export function formatMoneyTickUnit(value, exchange = exchanges.upbit) {
  const text = formatMoneyTick(value, exchange)
  return exchange.market === 'KRW' ? text : `${text} USDT`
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

export function formatPercent(rate) {
  if (!Number.isFinite(rate)) return '—'
  const abs = Math.abs(rate) * 100
  const sign = rate < 0 ? '−' : rate > 0 ? '+' : ''
  return `${sign}${abs.toFixed(1)}%`
}

// 입력 칸처럼 가격을 그대로 넣을 때 통화 규모에 맞게 반올림한다.
export function chipPrice(value) {
  if (!Number.isFinite(value) || value <= 0) return ''
  if (value >= 1000) return String(Math.round(value * 100) / 100)
  if (value >= 1) return String(Math.round(value * 10000) / 10000)
  return String(Math.round(value * 1e8) / 1e8)
}

// ── 날짜 ──────────────────────────────────────────────
// 매매 시기는 'YYYY-MM-DD'(한국 시간 기준)로 다룬다.
export function isDateText(value) {
  const text = String(value ?? '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  return !Number.isNaN(Date.parse(`${text}T00:00:00Z`))
}

export function todayISO(now = new Date()) {
  const shifted = new Date(now.getTime() + 9 * 3600 * 1000)
  return shifted.toISOString().slice(0, 10)
}

export function shiftDate(iso, days) {
  const base = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(base.getTime())) return iso
  base.setUTCDate(base.getUTCDate() + days)
  return base.toISOString().slice(0, 10)
}

export function daysBetween(from, to) {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.round((end - start) / 86400000)
}

// 처음 열었을 때는 '한 달 전에 사서 오늘까지 들고 있는' 상태로 시작한다.
export function defaultBuyDate(now = new Date()) {
  return shiftDate(todayISO(now), -30)
}

export function dateLabel(iso) {
  if (!isDateText(iso)) return '—'
  return iso.replace(/-/g, '.')
}

export function dateShort(iso) {
  if (!isDateText(iso)) return '—'
  return `${iso.slice(5, 7)}.${iso.slice(8, 10)}`
}

// 매수일~매도일(보유 중이면 오늘) 구간. 매수일이 더 늦으면 invalid.
export function dateRange(params = {}, now = new Date()) {
  const today = todayISO(now)
  const from = isDateText(params.buyDate) ? params.buyDate : defaultBuyDate(now)
  const raw = isDateText(params.sellDate) ? params.sellDate : today
  const to = params.holding === '0' ? raw : today
  return { from, to, days: Math.max(0, daysBetween(from, to)), valid: from <= to }
}

// 일봉 목록에서 해당 날짜(없으면 그 이전 마지막) 종가를 찾는다.
export function closeOn(candles = [], date = '') {
  const list = (Array.isArray(candles) ? candles : [])
    .filter((row) => Number.isFinite(row?.close) && row.close > 0)
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
  if (!list.length) return 0
  const exact = list.find((row) => row.date === date)
  if (exact) return exact.close
  const before = list.filter((row) => String(row.date) <= String(date)).pop()
  return before ? before.close : list[0].close
}

// ── 일봉 캐시 ──────────────────────────────────────────
// 결과 카드와 스토리 PNG가 같은 일봉을 쓰도록 페이지 안에서만 기억한다.
const candleStore = new Map()

export function candleKey(market, symbol, from, to) {
  return `${market}:${symbol}:${from}:${to}`
}

export function rememberCandles(key, list) {
  if (!key || !Array.isArray(list) || !list.length) return
  candleStore.set(key, list)
}

export function cachedCandles(key) {
  return candleStore.get(key) ?? []
}

// ── 멘트 ──────────────────────────────────────────────
// 코인판 말투(~했제 / ~그랬제)만 쓴다. 구간: 대박 / 소소한 수익 / 본전 / 손실 / 청산.
export const messagePools = {
  moon: [
    '했제. 이건 운이라 하기엔 좀 크제. 스크린샷은 남겨 두제.',
    '어제까지 욕하던 놈들 오늘 다 조용하제. 그랬제.',
    '이걸 왜 여기서 샀제. 했제, 이렇게 될 줄은 나도 몰랐제.',
    '인생 한 방이 이거였제. 이제 다들 뭐 했냐고 묻겠제. 그랬제.',
    '숏 잡은 사람한테는 미안하제. 그랬제, 이게 시장이제.',
    '계좌가 두 배 됐제. 했제, 이제 손절도 두 배로 아프겠제.',
    '했제 그랬제. 이번엔 파는 쪽이었제. 다음엔 모르제.',
    '이 정도면 오늘은 매매창 닫고 국밥 먹자 했제.',
  ],
  gain: [
    '했제. 밥값은 벌었제. 그 이상은 다음에 하제.',
    '썩지는 않았제. 했제, 손가락 빨 정도는 아니었어.',
    '한 끼 든든하제. 그랬제, 이게 꾸준함이제.',
    '크게 기대하지도, 아쉬워하지도 말자 했제.',
    '수수료 떼면 하나 줄겠제. 그랬제, 그래도 남았으니 됐제.',
    '했제. 오늘은 안 잃은 것만으로도 감사하제.',
    '이 정도면 운으로 치부하지 말자 했제. 그랬제.',
    '사는 것보다 파는 게 어렵다 했제. 이번엔 잘 팔았제.',
  ],
  flat: [
    '본전이면 다행이라 했제. 수수료는 님이 냈지만.',
    '했제, 그랬제. 열심히 봤는데 계좌는 그대로제.',
    '계좌는 그대로인데 눈만 아팠제. 그랬제.',
    '손 안 대고 지킨 것도 실력이라 했제. 그랬제.',
    '이 정도면 잘 막았제. 그랬제, 다음엔 조금 일찍 들어가제.',
    '본전 왔다 갔다 하는 게 제일 지루하제. 그랬제.',
    '아무 일도 안 일어났제. 그랬제, 이런 날도 있는 거제.',
    '여기서 욕심내면 또 물리제. 그랬제, 오늘은 여기까지 하제.',
  ],
  loss: [
    '했제. 조금 긁혔제. 손가락은 남았어.',
    '그랬제. 이런 날엔 물타기하고 싶어지제. 손가락이 참아야 하제.',
    '손절 안 한 사람은 여기서 다들 접었제. 그랬제.',
    '크게 잃은 건 아니제. 그 정도로 위로하자 했제.',
    '레버리지는 성격을 그대로 보여 주제. 했제, 오늘은 조급했제.',
    '했제, 그랬제. 차트는 내 사정을 몰라 주제.',
    '이번엔 운이 없었제. 그랬제, 다음에도 없을 수 있제.',
    '잃은 만큼 배웠다고 치자 했제. 그럼 오늘은 많이 배웠제.',
  ],
  liq: [
    '했제. 청산됐제. 그랬제, 시장은 배려 안 하제.',
    '지금 필요한 건 새 계좌가 아니라 휴식이제. 그랬제.',
    '했제 그랬제. 마지막쯤엔 이미 각오했제.',
    '레버리지 100배는 용감한 게 아니라 무모했제. 했제.',
    '잃은 건 돈이고 남은 건 경험이라 했제. 그 경험도 팔리면 좋겠제.',
    '청산 알림 왔제. 그랬제, 알림을 꺼도 돈은 안 돌아오제.',
    '오늘은 여기까지 하자 했제. 내일도 시장은 열제.',
    '했제, 그랬제. 이 손가락으로 또 하겠제.',
  ],
}

export const tierLabels = {
  moon: { level: 'safe', label: '대박', text: '레버리지 손익은 그대로 실현된다고 보고 계산했어요. 수수료와 펀딩비는 빠지지 않았어요.' },
  gain: { level: 'safe', label: '수익', text: '원금보다 늘었어요. 레버리지 손익은 그대로 실현된다고 보고 계산했어요.' },
  flat: { level: 'safe', label: '본전', text: '원금 근처예요. 수수료와 펀딩비까지 넣으면 조금 마이너스가 될 수 있어요.' },
  loss: { level: 'warn', label: '손실', text: '원금 일부가 줄었어요. 레버리지는 하락도 같은 배수로 키웁니다.' },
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
  if (rate >= 1) return 'moon'
  if (rate >= 0.02) return 'gain'
  if (rate <= -0.02) return 'loss'
  return 'flat'
}

// 수익률 등급 — 청산·손실부터 신까지 일곱 단계.
// 하락 구간은 '이하'까지, 상승 구간은 '미만'까지 묶는다.
export const gradeSteps = [
  { id: 'human', label: '인간지표', max: -0.5, inclusive: true, tone: 'alert', note: '반대로 했다면 이만큼은 벌었겠제. 오늘은 시장에 밥값을 냈제.' },
  { id: 'ant', label: '개미', max: -0.15, inclusive: true, tone: 'warn', note: '뼈만 긁혔제. 다행히 손가락은 붙어 있제.' },
  { id: 'citizen', label: '소시민', max: 0.15, inclusive: false, tone: 'safe', note: '어제랑 똑같제. 그랬제, 안 잃은 게 어디여.' },
  { id: 'beast', label: '야수', max: 0.5, inclusive: false, tone: 'safe', note: '제법 벌었제. 이 정도면 저녁에 고기 먹어도 되겠제.' },
  { id: 'whale', label: '고래', max: 1.5, inclusive: false, tone: 'safe', note: '계좌가 두꺼워졌제. 이제 남들 보는 눈이 다르제.' },
  { id: 'force', label: '세력', max: 5, inclusive: false, tone: 'safe', note: '이쯤 되면 주변이 다 친구 하겠제. 그랬제.' },
  { id: 'god', label: '신', max: Infinity, inclusive: false, tone: 'safe', note: '이건 뭐라 해야 하제. 스크린샷부터 남겨 두제.' },
]

export function gradeOf(rate) {
  const value = Number.isFinite(rate) ? rate : 0
  return gradeSteps.find((step) => (step.inclusive ? value <= step.max : value < step.max))
    ?? gradeSteps[gradeSteps.length - 1]
}

// ── 차트 ──────────────────────────────────────────────
// 일봉 종가를 0~1 좌표로 줄여 준다. 매수·매도 지점과 추정 청산가를 함께 돌려준다.
// 일봉이 없으면(API 실패) 매수가 → 매도가 직선으로 대신 그린다.
const chartBudget = 60

export function hetjeChart(plan = {}, candles = []) {
  const entry = Number(plan.entry) || 0
  const exit = Number(plan.current) || 0
  let series = (Array.isArray(candles) ? candles : [])
    .filter((row) => Number.isFinite(row?.close) && row.close > 0)
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const synthetic = series.length < 2
  if (synthetic) {
    series = [
      { date: plan.buyDate ?? '', close: entry },
      { date: plan.exitDate ?? plan.sellDate ?? '', close: exit },
    ]
  }
  if (series.length > chartBudget) {
    const step = (series.length - 1) / (chartBudget - 1)
    series = Array.from({ length: chartBudget }, (_, index) => series[Math.round(index * step)])
  }

  const values = series.map((row) => row.close).concat([entry, exit])
  let low = Math.min(...values)
  let high = Math.max(...values)
  const liqPrice = Number(plan.liqPrice) || 0
  if (liqPrice > 0) {
    low = Math.min(low, liqPrice)
    high = Math.max(high, liqPrice)
  }
  if (!(high > low)) {
    const spread = Math.max(high * 0.02, 1e-8)
    low -= spread
    high += spread
  }
  const pad = (high - low) * 0.1
  low -= pad
  high += pad

  const toY = (price) => {
    const y = (high - price) / (high - low)
    return Math.min(1, Math.max(0, y))
  }
  const lastIndex = series.length - 1
  const points = series.map((row, index) => ({
    x: lastIndex ? index / lastIndex : 0,
    y: toY(row.close),
    price: row.close,
    date: row.date,
  }))
  const first = points[0]
  const last = points[points.length - 1]

  return {
    points,
    buy: { x: 0, y: toY(entry), price: entry, date: plan.buyDate ?? '' },
    sell: { x: 1, y: toY(exit), price: exit, date: plan.exitDate ?? plan.sellDate ?? '' },
    liq: liqPrice > 0 ? { y: toY(liqPrice), price: liqPrice } : null,
    first,
    last,
    low,
    high,
    synthetic,
    up: exit >= entry,
  }
}

// ── 계산 ──────────────────────────────────────────────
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
  const now = context.now instanceof Date ? context.now : new Date()
  const normalized = normalizeHetje(params, now)
  const exchange = exchanges[normalized.market]
  const lev = Number(normalized.lev)
  const principal = Number(normalized.principal)
  const entry = parsePrice(normalized.entry)
  const live = parsePrice(normalized.live) || parsePrice(context.live)
  const manual = parsePrice(normalized.manual)
  const holding = normalized.holding !== '0'
  // 매도가를 넣어 뒀으면 그 값이 종가가 되고, 보유 중이면 지금 시세가 종가가 된다.
  const current = manual || (holding ? live : 0)
  const symbol = normalized.coin
  const name = coinLabel(symbol, normalized.coinName, extra)
  const side = normalized.side
  const exitDate = holding ? todayISO(now) : normalized.sellDate

  const base = {
    ...normalized,
    exchange,
    symbol,
    name,
    lev,
    principal,
    entry,
    current,
    live,
    holding,
    buyDate: normalized.buyDate,
    exitDate,
    chartKey: candleKey(normalized.market, symbol, normalized.buyDate, exitDate),
  }

  if (!entry) {
    return { ...base, ready: false, waiting: '매수 가격을 넣거나 매수 날짜를 골라 주세요.' }
  }
  if (!current) {
    return {
      ...base,
      ready: false,
      waiting: holding
        ? '현재가를 불러오는 중이에요. 시세가 안 뜨면 현재가를 직접 넣어 주세요.'
        : '매도 가격을 넣거나 매도 날짜를 골라 주세요.',
    }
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
    ? `청산 — ${name} ${sideLabel} ${lev}배가 버티지 못했제`
    : `${formatMoneyExact(pnl, exchange)} ${pnl > 0 ? '수익' : pnl < 0 ? '손실' : '본전'} · 평가금 ${formatMoneyTickUnit(value, exchange)}`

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

export function normalizeHetje(params = {}, now = new Date()) {
  const market = exchanges[params.market] ? params.market : defaultHetje.market
  const exchange = exchanges[market]
  const today = todayISO(now)
  return {
    market,
    coin: cleanSymbol(params.coin),
    coinName: String(params.coinName ?? '').trim().slice(0, 20),
    side: params.side === 'short' ? 'short' : 'long',
    buyDate: isDateText(params.buyDate) ? params.buyDate : defaultBuyDate(now),
    sellDate: isDateText(params.sellDate) ? params.sellDate : today,
    holding: params.holding === '0' ? '0' : '1',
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
  market: 'hx', coin: 'hc', coinName: 'hn', side: 'hs', entry: 'he', lev: 'hl', principal: 'hm',
  rider: 'hr', live: 'hv', manual: 'hu', seed: 'hg', buyDate: 'hb', sellDate: 'hse', holding: 'hhold',
}

export function hetjeQuery(params = {}, now = new Date()) {
  const normalized = normalizeHetje(params, now)
  const pairs = ['tool=hetje', `hx=${normalized.market}`, `hc=${normalized.coin}`]
  if (normalized.coinName) pairs.push(`hn=${encodeURIComponent(normalized.coinName)}`)
  pairs.push(
    `hs=${normalized.side}`,
    `hb=${normalized.buyDate}`,
    `hse=${normalized.sellDate}`,
    `hhold=${normalized.holding}`,
    `he=${normalized.entry}`,
    `hl=${normalized.lev}`,
    `hm=${normalized.principal}`,
  )
  if (normalized.rider) pairs.push(`hr=${encodeURIComponent(normalized.rider)}`)
  if (normalized.live) pairs.push(`hv=${normalized.live}`)
  if (normalized.manual) pairs.push(`hu=${normalized.manual}`)
  pairs.push(`hg=${normalized.seed}`)
  return pairs.join('&')
}

export function restoreHetje(search, now = new Date()) {
  const query = new URLSearchParams(search)
  const market = exchanges[query.get(keys.market)] ? query.get(keys.market) : defaultHetje.market
  return normalizeHetje({
    market,
    coin: query.get(keys.coin) ?? defaultHetje.coin,
    coinName: query.get(keys.coinName) ?? '',
    side: query.get(keys.side) ?? defaultHetje.side,
    buyDate: query.get(keys.buyDate) ?? '',
    sellDate: query.get(keys.sellDate) ?? '',
    holding: query.get(keys.holding) ?? defaultHetje.holding,
    entry: query.get(keys.entry) ?? '',
    lev: query.get(keys.lev) ?? defaultHetje.lev,
    principal: query.get(keys.principal) ?? exchanges[market].principal,
    rider: query.get(keys.rider) ?? '',
    live: query.get(keys.live) ?? '',
    manual: query.get(keys.manual) ?? '',
    seed: query.get(keys.seed) ?? '0',
  }, now)
}
