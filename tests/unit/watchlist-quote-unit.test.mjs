import test from 'node:test'
import assert from 'node:assert/strict'
import { currencyPrefix, watchlistQuoteUnit } from '../../src/utils/watchlistQuoteUnit.js'

test('watchlist currencies follow the listing market and explicit quote metadata', () => {
  assert.equal(watchlistQuoteUnit({ market: 'USStock', symbol: 'AAPL' }), 'USD')
  assert.equal(watchlistQuoteUnit({ market: 'HKStock', symbol: '03690' }), 'HKD')
  assert.equal(watchlistQuoteUnit({ market: 'CNStock', symbol: '600498' }), 'CNY')
  assert.equal(watchlistQuoteUnit({ market: 'USStock', quote_currency: 'eur' }), 'EUR')
  assert.equal(watchlistQuoteUnit({ market: 'Unknown' }), '')
  assert.equal(currencyPrefix('USD'), '$')
  assert.equal(currencyPrefix('HKD'), 'HK$')
  assert.equal(currencyPrefix('USDT'), '$')
})

test('crypto quote units do not confuse settlement currency with price currency', () => {
  assert.equal(watchlistQuoteUnit({ market: 'Crypto', symbol: 'BTC/USDT' }), 'USDT')
  assert.equal(watchlistQuoteUnit({ market: 'Crypto', symbol: 'ETH/BTC' }), 'BTC')
  assert.equal(watchlistQuoteUnit({ market: 'Crypto', symbol: 'Crypto:BTC/USD:BTC@okx:swap', settle_currency: 'BTC' }), 'USD')
  assert.equal(watchlistQuoteUnit({ market: 'Crypto', symbol: 'BTC-USDC-SWAP' }), 'USDC')
  assert.equal(watchlistQuoteUnit({ market: 'Forex', symbol: 'EURUSD' }), 'USD')
})

test('futures display index points separately from settlement money and preserve known FX quotes', () => {
  assert.equal(watchlistQuoteUnit({ market: 'Futures', symbol: 'MNQZ26', currency: 'USD' }), 'points')
  assert.equal(watchlistQuoteUnit({ market: 'Futures', symbol: 'MESZ26', product_meta: { quote_unit: 'index_points', quote_currency: 'USD' } }), 'points')
  assert.equal(watchlistQuoteUnit({ market: 'Futures', symbol: '6AZ26' }), 'USD')
  assert.equal(watchlistQuoteUnit({ market: 'Futures', symbol: 'UNKNOWN' }), '')
})
