import test from 'node:test'
import assert from 'node:assert/strict'
import { selectHomeMarketOverview } from '../../src/utils/homeMarketOverview.js'

test('major assets combine crypto and indices with stable identity and real price changes', () => {
  const items = selectHomeMarketOverview([
    { symbol: '^IXIC', price: 24186.78, change_percent: -2.37 },
    { name_en: 'S&P 500', price: 7297.07, change_percent: -1.47 },
    { symbol: '^DJI', price: 50760.79, change_percent: -0.77 }
  ], [
    { symbol: 'ETH', price: 1450.5, change_24h: 0 },
    { symbol: 'BTC', price: 48000, change_24h: 1.2 }
  ])
  assert.deepEqual(items.map(item => [item.key, item.price, item.change]), [
    ['bitcoin', 48000, 1.2], ['ethereum', 1450.5, 0], ['sp500', 7297.07, -1.47], ['nasdaq', 24186.78, -2.37]
  ])
})

test('missing crypto overview prefers spot quotes and excludes unrelated markets or similarly named assets', () => {
  const items = selectHomeMarketOverview([], [{ symbol: 'BTC', price: 0 }], [
    { market: 'Crypto', symbol: 'BTC/USDT', market_type: 'swap', price: 49999 },
    { market: 'USStock', symbol: 'BTC', price: 40 },
    { market: 'Crypto', symbol: 'WBTC/USDT', price: 47990 },
    { market: 'Crypto', symbol: 'BTC/USDT', market_type: 'spot', price: 48010, changePercent: -1.5 },
    { market: 'Crypto', symbol: 'ETH/USDT', price: 'NaN' }
  ])
  assert.equal(items[0].price, 48010)
  assert.equal(items[0].change, -1.5)
  assert.equal(items[0].source, 'watchlist')
  assert.equal(items[0].product, 'spot')
  assert.equal(items[1].price, null)
  assert.equal(items[1].change, null)
  assert.equal(items[2].price, null)
})

test('derivative quote fallback carries its product type for an explicit contract label', () => {
  const items = selectHomeMarketOverview([], [], [
    { market: 'Crypto', symbol: 'BTC/USDT', market_type: 'swap', price: 49000 },
    { market: 'Crypto', symbol: 'ETH/USDT', market_type: 'spot', source_market_type: 'swap', price: 1500 }
  ])
  assert.equal(items[0].price, 49000)
  assert.equal(items[0].product, 'swap')
  assert.equal(items[1].product, 'swap')
})

test('overview values take precedence over fallback and missing changes stay unknown', () => {
  const items = selectHomeMarketOverview([], [{ symbol: 'BTC', price: 48000 }], [
    { market: 'Crypto', symbol: 'BTC/USDT', price: 47000, changePercent: 3 }
  ])
  assert.equal(items[0].price, 48000)
  assert.equal(items[0].change, null)
  assert.equal(items[0].source, 'overview')
})
