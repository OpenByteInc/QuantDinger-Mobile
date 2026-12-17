import test from 'node:test'
import assert from 'node:assert/strict'
import { homePortfolioGroups, recordRunTrends } from '../../src/utils/homePortfolio.js'

const live = overrides => ({ status: 'running', execution_mode: 'live', symbol: 'BTC/USDT', initial_capital: 1000, total_pnl: 100, ...overrides })

test('home portfolio keeps currencies separate and excludes stopped and signal runs', () => {
  const rows = homePortfolioGroups([
    live({}), live({ initial_capital: 2000, total_pnl: -40 }),
    live({ symbol: '03690', market: 'HKStock', initial_capital: 100000, total_pnl: -1000 }),
    live({ status: 'stopped' }), live({ execution_mode: 'signal' })
  ])
  assert.deepEqual(rows.map(({ currency, count, equity, return: value }) => [currency, count, equity, value]), [
    ['USDT', 2, 3060, 2], ['HKD', 1, 99000, -1]
  ])
})

test('an incomplete group does not present a partial amount as a complete portfolio', () => {
  const [missingPnl] = homePortfolioGroups([live({}), live({ total_pnl: null })])
  assert.equal(missingPnl.capital, 2000)
  assert.equal(missingPnl.pnl, null)
  assert.equal(missingPnl.equity, null)
  assert.equal(missingPnl.return, null)
  const [missingCapital] = homePortfolioGroups([live({ initial_capital: null }), live({})])
  assert.equal(missingCapital.capital, null)
  assert.equal(missingCapital.equity, null)
  assert.equal(missingCapital.return, null)
})

test('zero PnL is a valid flat return and zero capital is not divided', () => {
  assert.equal(homePortfolioGroups([live({ total_pnl: 0 })])[0].return, 0)
  assert.equal(homePortfolioGroups([live({ initial_capital: 0 })])[0].return, null)
  assert.deepEqual(homePortfolioGroups([]), [])
})

test('nested runtime data and qualified contract symbols retain the quote currency', () => {
  const [group] = homePortfolioGroups([{
    status: 'RUNNING', trading_config: { execution_mode: 'live', symbol: 'Crypto:ETH/USDT:USDT@okx:swap', initial_capital: '200' }, performance: { net_pnl: '-20' }
  }])
  assert.equal(group.currency, 'USDT')
  assert.equal(group.equity, 180)
  assert.equal(group.return, -10)
})

test('unknown currency is kept separate instead of guessed or merged', () => {
  const rows = homePortfolioGroups([live({ id: 1, symbol: 'unknown' }), live({ id: 2, symbol: 'unknown' }), live({ currency: ' usd ' })])
  assert.equal(rows.length, 3)
  assert.deepEqual(rows.map(row => row.currency), ['', '', 'USD'])
})

test('run charts keep comparable refreshes only and reset for changed scope, gaps and missing data', () => {
  const a = live({ id: 1 })
  const b = live({ id: 2 })
  const record = (prev, rows, at) => recordRunTrends(prev, homePortfolioGroups(rows), at)
  const first = record(new Map(), [a, b], 100)
  const second = record(first, [{ ...b, total_pnl: 55 }, a], 130)
  assert.deepEqual(second.get('USDT').points, [[100, 200], [130, 155]])
  assert.deepEqual(record(second, [a, b], 130).get('USDT').points, [[100, 200], [130, 200]])
  assert.deepEqual(record(second, [a, { ...b, id: 3 }], 160).get('USDT').points, [[160, 200]])
  assert.deepEqual(record(second, [a, b], 800).get('USDT').points, [[800, 200]])
  assert.equal(record(second, [a, { ...b, total_pnl: null }], 160).size, 0)
  let samples = new Map()
  for (let i = 0; i < 132; i++) samples = record(samples, [a], i * 30)
  assert.equal(samples.get('USDT').points.length, 120)
})
