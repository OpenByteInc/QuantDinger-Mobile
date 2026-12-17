import { test } from 'node:test'
import assert from 'node:assert/strict'
import { portfolioSeries, recentPrices, priceMovement, holdingPreview, holdingMentions, holdingQuoteKey, marketMovements } from '../../src/views/asset-overview/homeSeries.mjs'

const now = 200000
const row = { market: 'USStock', symbol: 'AAA', value: 100 }
const snapshot = (age, total, price) => ({ at: now - age, total, prices: { 'USStock:AAA': price } })

test('home trend uses complete samples in timestamp order without mutating shared history', () => {
  const data = [snapshot(0, 12), snapshot(3600, 11), snapshot(-1, 13), snapshot(90000, 10),
    { ...snapshot(500, 3), missing: ['AAA'] }, snapshot(1800, null)]
  assert.deepEqual(portfolioSeries(data, now, 1), [[now - 3600, 11], [now, 12]])
  assert.equal(portfolioSeries(data, now, Infinity).length, 3)
  assert.equal(data[0].at, now)
})

test('missing or short price history cannot imply a daily move, and a quoted zero wins', () => {
  const recent = recentPrices([snapshot(0, 0, 120), snapshot(86400, 0, 100), snapshot(123, 0, -1)], now)
  assert.equal(priceMovement(row, []).delta, null)
  assert.equal(priceMovement(row, recent.slice(1)).delta, null)
  assert.equal(priceMovement(row, recent).points.length, 2)
  assert.ok(Math.abs(priceMovement(row, recent).delta - 0.2) < 1e-9)
  assert.equal(priceMovement({ ...row, change_percent: 0 }, recent).delta, 0)
  assert.equal(priceMovement({ ...row, changePercent: -2 }, recent).delta, -0.02)
})

test('preview excludes cash, ranks absolute exposure, and never assigns a spot chart to a contract', () => {
  const positions = [{ market: 'Cash', value: 9999 }, row, { ...row, value: -300 },
    { ...row, value: 180 }, { ...row, contract: true, notional: 540 }]
  const result = holdingPreview(positions, [snapshot(86400, 20, 1), snapshot(0, 30, 2)])
  assert.deepEqual(result.map(({ row }) => row.notional ?? row.value), [540, -300, 180])
  assert.equal(result[0].delta, null)
  assert.deepEqual(result[0].points, [])
  assert.equal(result[1].points.length, 2)
})

test('holding sheet only quotes matching lines of the current report', () => {
  const text = '[AAAA] 1\n[aaa] 2\n[Company Three] 3'
  assert.deepEqual(holdingMentions(text, row), ['[aaa] 2'])
  assert.deepEqual(holdingMentions(text, { name: 'Company Three' }), ['[Company Three] 3'])
  assert.deepEqual(holdingMentions('', row), [])
})

test('batch quotes keep exchange, contract and spot movements separate from accounting marks', () => {
  const spot = { market: 'Crypto', symbol: 'BTC/USDT', venue: 'OKX', mark: 101 }
  const quotes = marketMovements([
    { ...spot, product: 'spot', price: 110, changePercent: 2 },
    { ...spot, product: 'swap', price: 111, changePercent: -1 },
    { ...spot, product: 'spot', venue: 'gate', price: 112, changePercent: 0 }
  ])
  const preview = r => holdingPreview([{ ...r, marketQuote: quotes.get(holdingQuoteKey(r)) }], [])[0]
  assert.equal(preview(spot).row.mark, 101)
  assert.equal(preview(spot).row.marketQuote.price, 110)
  assert.equal(preview(spot).delta, 0.02)
  assert.equal(preview({ ...spot, venue: 'okx', contract: true }).delta, -0.01)
  assert.equal(preview({ ...spot, venue: 'gate' }).delta, 0)
  assert.equal(preview({ ...spot, venue: 'bitget' }).delta, null)
})

test('stock quotes ignore stale data, incomplete changes and invalid prices', () => {
  for (const invalid of [{ stale: true }, { price: 0 }, { price: Infinity }, { changePercent: null }, { changePercent: NaN }]) {
    assert.equal(marketMovements([{ ...row, price: 110, changePercent: 1, ...invalid }]).size, 0)
  }
  const quotes = marketMovements([{ ...row, product: 'spot', price: 102, changePercent: 2 }])
  assert.equal(quotes.get(holdingQuoteKey({ ...row, venue: 'alpaca' })).change, 2)
})
