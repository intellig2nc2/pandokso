import {
  cachedCandles, dateLabel, dateShort, formatMoneyExact, formatMoneyTick, formatMoneyTickUnit, formatPercent, formatPrice,
  hetjeChart, hetjePlan, messageFor,
} from '../calculators/hetje.js'
import { badges } from '../assets/badges/index.js'

// 08 했제와 그랬제 — 9:16 스토리 PNG(1080×1920)를 Canvas 2D로 직접 그린다.
// 배지는 육각형 패스로 잘라(ctx.clip) 합성하고, 차트는 일봉 종가를 그대로 잇는다.

const W = 1080
const H = 1920
const M = 84
const INK = '#f4f6fa'
const MUTED = '#8b929d'
const DIM = '#6b7280'
const LINE = '#1b1f26'
const UP = '#00e58f'
const DOWN = '#ff5c5c'
const WARN = '#f5b43c'
const BUY = '#59a6ff'

const font = (weight, size) => `${weight} ${size}px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif`

function toneColor(tone) {
  if (tone === 'alert') return DOWN
  if (tone === 'warn') return WARN
  return UP
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('badge-load'))
    image.src = src
  })
}

function hexPath(ctx, hex, box) {
  ctx.beginPath()
  hex.forEach(([x, y], index) => {
    const px = box.x + x * box.w
    const py = box.y + y * box.h
    if (index) ctx.lineTo(px, py)
    else ctx.moveTo(px, py)
  })
  ctx.closePath()
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean)
  const lines = []
  let current = ''
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (current && ctx.measureText(next).width > maxWidth) {
      lines.push(current)
      current = word
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines.flatMap((row) => {
    if (ctx.measureText(row).width <= maxWidth) return [row]
    const chunks = []
    let chunk = ''
    for (const char of row) {
      if (chunk && ctx.measureText(chunk + char).width > maxWidth) {
        chunks.push(chunk)
        chunk = char
      } else {
        chunk += char
      }
    }
    if (chunk) chunks.push(chunk)
    return chunks
  })
}

// 한 줄이 폭을 넘으면 글자를 줄여 가며 맞춘다.
function fitFont(ctx, text, weight, size, maxWidth, minSize = 60) {
  let next = size
  ctx.font = font(weight, next)
  while (ctx.measureText(text).width > maxWidth && next > minSize) {
    next -= 2
    ctx.font = font(weight, next)
  }
  return next
}

function drawChart(ctx, plan, chart, box) {
  const { x0, x1, y0, y1 } = box
  const toX = (x) => x0 + x * (x1 - x0)
  const toY = (y) => y0 + y * (y1 - y0)
  const stroke = chart.up ? UP : DOWN

  // 곡선 아래 면
  const area = ctx.createLinearGradient(0, y0, 0, y1)
  area.addColorStop(0, chart.up ? 'rgba(0,229,143,0.24)' : 'rgba(255,92,92,0.24)')
  area.addColorStop(1, 'rgba(5,5,6,0)')
  ctx.beginPath()
  ctx.moveTo(toX(chart.points[0].x), toY(chart.points[0].y))
  for (const point of chart.points.slice(1)) ctx.lineTo(toX(point.x), toY(point.y))
  ctx.lineTo(toX(1), y1)
  ctx.lineTo(toX(0), y1)
  ctx.closePath()
  ctx.fillStyle = area
  ctx.fill()

  // 추정 청산가 점선
  if (chart.liq) {
    const liqY = toY(chart.liq.y)
    ctx.save()
    ctx.setLineDash([16, 13])
    ctx.strokeStyle = 'rgba(255,77,77,0.9)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x0, liqY)
    ctx.lineTo(x1, liqY)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = DOWN
    ctx.font = font(600, 30)
    // 숏은 청산선이 매수 지점 위에 와서 매수 라벨과 겹친다. 그때는 오른쪽 정렬.
    const onRight = chart.liq.y < chart.buy.y
    ctx.textAlign = onRight ? 'right' : 'left'
    ctx.fillText(
      `청산가 ${formatPrice(chart.liq.price, plan.exchange)}`,
      onRight ? x1 : x0,
      Math.min(y1 + 2, liqY + 44),
    )
    ctx.textAlign = 'left'
  }

  // 가격 선
  ctx.beginPath()
  ctx.moveTo(toX(chart.points[0].x), toY(chart.points[0].y))
  for (const point of chart.points.slice(1)) ctx.lineTo(toX(point.x), toY(point.y))
  ctx.strokeStyle = stroke
  ctx.lineWidth = 6
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.stroke()

  const dot = (point, color) => {
    const x = toX(point.x)
    const y = toY(point.y)
    ctx.beginPath()
    ctx.arc(x, y, 11, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = 5
    ctx.strokeStyle = '#050506'
    ctx.stroke()
    return { x, y }
  }
  const buy = dot(chart.buy, BUY)
  const sell = dot(chart.sell, stroke)

  ctx.font = font(600, 30)
  ctx.fillStyle = '#d3d7de'
  ctx.textAlign = 'left'
  const buyText = `매수 ${dateShort(chart.buy.date)}`
  const sellText = `매도 ${dateShort(chart.sell.date)}`
  const buyLabelY = buy.y - 22 < y0 + 8 ? buy.y + 46 : buy.y - 22
  ctx.fillText(buyText, x0, buyLabelY)
  ctx.textAlign = 'right'
  const sellLabelY = sell.y - 22 < y0 + 8 ? sell.y + 46 : sell.y - 22
  ctx.fillText(sellText, x1, sellLabelY)
  ctx.textAlign = 'left'
}

function paintStory(ctx, plan, chart, image, badge) {
  ctx.fillStyle = '#050506'
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W / 2, 40, 30, W / 2, 40, 1180)
  glow.addColorStop(0, 'rgba(24,30,40,0.95)')
  glow.addColorStop(1, 'rgba(5,5,6,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, 1300)

  ctx.textBaseline = 'alphabetic'

  // 상단 NO.08 / 했제와 그랬제
  ctx.font = font(700, 34)
  const tag = 'NO.08'
  ctx.fillStyle = MUTED
  ctx.fillText(tag, M, 152)
  let cursor = M + ctx.measureText(tag).width + 22
  ctx.fillStyle = '#3a3f48'
  ctx.fillText('/', cursor, 152)
  cursor += ctx.measureText('/').width + 22
  ctx.fillStyle = '#d7dbe2'
  ctx.fillText('했제와 그랬제', cursor, 152)

  // 종목 / 포지션
  const pair = `${plan.symbol} / ${plan.exchange.market}`
  const side = `${plan.side === 'long' ? 'LONG' : 'SHORT'} ${plan.lev}x`
  const pairSize = fitFont(ctx, pair, 800, 58, 520)
  ctx.fillStyle = INK
  ctx.fillText(pair, M, 258)
  const pairWidth = ctx.measureText(pair).width
  const sideSize = Math.round(pairSize * 0.74)
  ctx.font = font(800, sideSize)
  ctx.fillStyle = plan.side === 'long' ? UP : DOWN
  ctx.fillText(side, M + pairWidth + 22, 258)

  // 수익률
  const rateText = plan.liquidated ? '−100.0%' : formatPercent(plan.rate)
  const rateColor = plan.liquidated || plan.rate < 0 ? DOWN : UP
  const rateSize = fitFont(ctx, rateText, 850, 150, 820, 70)
  ctx.font = font(850, rateSize)
  ctx.fillStyle = rateColor
  ctx.fillText(rateText, M - 4, 452)

  // 손익 · 평가금
  const pnlLine = plan.liquidated
    ? `원금 전액 손실 · 평가금 ${formatMoneyTickUnit(0, plan.exchange)}`
    : `${formatMoneyExact(plan.pnl, plan.exchange)} ${plan.pnl > 0 ? '수익' : plan.pnl < 0 ? '손실' : '본전'} · 평가금 ${formatMoneyTickUnit(plan.value, plan.exchange)}`
  ctx.font = font(600, 40)
  ctx.fillStyle = '#c8ccd4'
  ctx.fillText(pnlLine, M, 522)

  // 등급 배지 (육각형 클립)
  const box = { x: 740, y: 48, w: 272, h: 272 }
  ctx.save()
  hexPath(ctx, badge.hex, box)
  ctx.clip()
  ctx.drawImage(image, box.x, box.y, box.w, box.h)
  ctx.restore()
  ctx.font = font(800, 46)
  ctx.fillStyle = toneColor(plan.grade.tone)
  ctx.textAlign = 'center'
  ctx.fillText(plan.grade.label, box.x + box.w / 2, 386)
  ctx.textAlign = 'left'

  // 차트
  drawChart(ctx, plan, chart, { x0: M + 12, x1: W - M - 12, y0: 596, y1: 1136 })

  // 구분선
  ctx.fillStyle = LINE
  ctx.fillRect(M, 1236, W - M * 2, 2)

  // 3열 요약
  const columns = [
    { label: `매수 ${dateLabel(plan.buyDate)}`, value: moneyText(plan.entry, plan) },
    { label: `매도 ${dateLabel(plan.exitDate)}`, value: moneyText(plan.current, plan) },
    { label: '원금 → 평가금', value: `${formatMoneyTick(plan.principal, plan.exchange)} → ${formatMoneyTick(plan.value, plan.exchange)}` },
  ]
  const colWidth = (W - M * 2) / 3
  columns.forEach((column, index) => {
    const x = M + colWidth * index
    ctx.textAlign = index === 2 ? 'right' : 'left'
    ctx.font = font(600, 28)
    ctx.fillStyle = MUTED
    ctx.fillText(column.label, index === 2 ? x + colWidth : x, 1306)
    ctx.font = font(800, 42)
    ctx.fillStyle = INK
    ctx.fillText(column.value, index === 2 ? x + colWidth : x, 1370)
  })
  ctx.textAlign = 'left'

  ctx.fillStyle = LINE
  ctx.fillRect(M, 1446, W - M * 2, 2)

  // 멘트
  const message = `“${messageFor(plan.tier, plan.seed)}”`
  ctx.font = font(750, 58)
  const lines = wrapLines(ctx, message, W - M * 2).slice(0, 3)
  ctx.fillStyle = INK
  lines.forEach((row, index) => {
    ctx.fillText(row, M, 1544 + index * 88)
  })

  // 푸터
  ctx.font = font(600, 30)
  ctx.fillStyle = DIM
  ctx.fillText('판독소 · pandokso.pages.dev', M, 1812)
  ctx.textAlign = 'right'
  ctx.fillText(plan.rider ? `@${plan.rider}` : '@sukkuppi', W - M, 1812)
  ctx.textAlign = 'left'
}

function moneyText(value, plan) {
  const price = formatPrice(value, plan.exchange)
  if (price === '—') return '—'
  return plan.exchange.market === 'KRW' ? `${price}원` : `${price} USDT`
}

export async function renderStoryBlob(params) {
  const plan = hetjePlan(params)
  if (!plan.ready) throw new Error('not-ready')
  const badge = badges[plan.grade.id] ?? badges.citizen
  const chart = hetjeChart(plan, cachedCandles(plan.chartKey))
  if (typeof document !== 'undefined' && document.fonts?.ready) await document.fonts.ready
  const image = await loadImage(badge.src)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  paintStory(ctx, plan, chart, image, badge)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('png-export'))
    }, 'image/png')
  })
}
