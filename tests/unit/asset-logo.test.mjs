import test from 'node:test'
import assert from 'node:assert/strict'
import { assetLogoSources, assetMonogram } from '../../src/utils/assetLogo.js'

test('stock logos preserve market identity and normalize broker symbol formats', () => {
  for (const symbol of ['AAPL', 'USStock:AAPL', 'AAPL.US']) {
    assert.equal(assetLogoSources({ market: 'USStock', symbol })[0], 'https://logoapi.sh/ticker/AAPL.svg?shape=square&fallback=404')
  }
  for (const symbol of ['03690', '3690.HK', 'HK.03690']) {
    assert.equal(assetLogoSources({ market: 'HKStock', symbol })[1], 'https://financialmodelingprep.com/image-stock/3690.HK.png')
  }
  assert.equal(assetLogoSources({ market: 'CNStock', symbol: '600498' })[0], 'https://financialmodelingprep.com/image-stock/600498.SS.png')
  assert.equal(assetLogoSources({ market: 'ChinaStock', symbol: 'SZ.000001' })[0], 'https://financialmodelingprep.com/image-stock/000001.SZ.png')
})

test('crypto logos use the base asset without falling back to a similarly named stock', () => {
  for (const symbol of ['BTC/USDT', 'BTC/USDT:USDT', 'Crypto:BTC/USDT@okx:swap', 'BTC-USDT-SWAP']) {
    assert.deepEqual(assetLogoSources({ market: 'Crypto', symbol }), ['https://logoapi.sh/crypto/BTC.svg?fallback=404'])
  }
  assert.deepEqual(assetLogoSources({ market: 'Crypto', symbol: 'QQQ/USDT' }), ['https://logoapi.sh/crypto/QQQ.svg?fallback=404'])
})

test('futures, unknown markets and malformed identifiers keep local fallback icons', () => {
  for (const asset of [
    { market: 'Futures', symbol: 'MESZ26' },
    { market: 'Forex', symbol: 'EUR/USD' },
    { market: 'Unknown', symbol: 'AAPL' },
    { market: 'USStock', symbol: '../../AAPL?token=secret' },
    { market: 'HKStock', symbol: 'AAPL' },
    { market: 'CNStock', symbol: 'NYSE:AAPL' },
    { market: 'Crypto', symbol: 'https://example.com' },
    {}
  ]) assert.deepEqual(assetLogoSources(asset), [])
})

test('fallback monograms identify the underlying asset without expiry or quote currency', () => {
  assert.equal(assetMonogram({ market: 'Futures', symbol: 'MNQZ26' }), 'MNQ')
  assert.equal(assetMonogram({ market: 'Futures', symbol: '6AZ26' }), '6A')
  assert.equal(assetMonogram({ market: 'Crypto', symbol: 'XAUT/USDT' }), 'XAUT')
  assert.equal(assetMonogram({ market: 'Crypto', symbol: 'Crypto:QQQ/USDT@okx:swap' }), 'QQQ')
})
