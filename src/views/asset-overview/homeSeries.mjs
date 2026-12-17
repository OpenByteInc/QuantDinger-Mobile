import { keyOf } from './analytics.mjs'

const day = 86400

function inPeriod (history, now, days) {
  const start = now - days * day
  return history.filter(p => Number.isFinite(p?.at) && p.at >= start && p.at <= now)
    .sort((a, b) => a.at - b.at)
}

export function portfolioSeries (history, now, days) {
  return inPeriod(history, now, days)
    .filter(p => Number.isFinite(p.total) && !p.missing?.length)
    .map(p => [p.at, p.total])
}

export function recentPrices (history, now) {
  return inPeriod(history, now, 1).filter(p => p.prices)
}

export function holdingQuoteKey (row) {
  const venue = row.market === 'Crypto' ? String(row.venue || '').toLowerCase() : ''
  const product = row.product || (row.contract ? 'swap' : 'spot')
  return JSON.stringify([row.market, row.symbol, venue, product])
}

export function marketMovements (quotes) {
  const result = new Map()
  for (const quote of quotes) {
    if (quote.stale || !quote.symbol || !quote.market) continue
    const { price, changePercent } = quote
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(changePercent)) continue
    result.set(holdingQuoteKey(quote), { price, change: changePercent })
  }
  return result
}

function samples (row, recent) {
  // Historical spot samples cannot stand in for a contract mark.
  if (row.contract) return []
  const key = keyOf(row)
  return recent.map(p => [p.at, p.prices[key]])
    .filter(([, price]) => Number.isFinite(price) && price > 0)
}

export function priceMovement (row, recent) {
  const points = samples(row, recent)
  const first = points[0]
  const last = points.at(-1)
  const change = row.marketQuote?.change ?? row.changePercent ?? row.change_percent
  if (Number.isFinite(change)) return { points, quoted: true, delta: change / 100 }
  const comparable = first && last[0] - first[0] >= 23 * 3600
  const delta = comparable ? last[1] / first[1] - 1 : null
  return { points, quoted: false, delta }
}

export function holdingPreview (positions, recent) {
  return positions.filter(r => r.market !== 'Cash')
    .sort((a, b) => Math.abs(b.notional ?? b.value ?? 0) - Math.abs(a.notional ?? a.value ?? 0))
    .slice(0, 3).map(row => ({ row, ...priceMovement(row, recent) }))
}

export function mentionsHolding (line, row) {
  const symbol = row.symbol?.trim().toUpperCase()
  const name = row.name?.trim()
  if (name?.length > 1 && line.includes(name)) return true
  return !!symbol && line.toUpperCase().split(/[^A-Z0-9./_-]+/).includes(symbol)
}

export function holdingMentions (text, row) {
  if (!text || !row) return []
  return text.split(/\r?\n/).map(line => line.trim()).filter(line => mentionsHolding(line, row)).slice(0, 2)
}
