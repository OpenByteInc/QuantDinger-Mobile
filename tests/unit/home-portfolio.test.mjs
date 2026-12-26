import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { homePortfolioGroups } from '../../src/utils/homePortfolio.js'
import { strategyCurrency, strategyTotalPnl } from '../../src/utils/strategyDisplay.js'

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

test('API normalization preserves missing amounts, explicit zero and legacy P&L fields', async () => {
  const source = readFileSync(new URL('../../src/api/index.js', import.meta.url), 'utf8')
  const normalize = source.slice(source.indexOf('const asObject ='), source.indexOf('const normalizePosition ='))
  const list = source.slice(source.indexOf('  getList:', source.indexOf('export const strategyApi')), source.indexOf('  getPortfolioSummary:'))
  let data = [{ id: 1, name: 'A', status: 'running', trading_config: '{"execution_mode":"live","symbol":"BTC/USDT"}' }]
  const api = new Function('http', 'strategyTotalPnl', normalize + 'return {' + list + '}')({ get: async () => ({ data }) }, strategyTotalPnl)
  const [row] = (await api.getList()).data
  assert.equal(row.initial_capital, null)
  assert.equal(row.performance.total_pnl, null)
  assert.equal(homePortfolioGroups([live({}), row])[0].equity, null)
  data = [0, null].map((total_pnl, id) => ({ id, name: 'A', total_pnl, total_profit: 7 }))
  assert.deepEqual((await api.getList()).data.map(row => row.performance.total_pnl), [0, 7])
  data = {}
  await assert.rejects(api.getList(), /invalid_strategy_list/)
  data = []
  assert.deepEqual((await api.getList()).data, [])
})

test('portfolio, list and detail share currency resolution for qualified symbols and market aliases', () => {
  assert.equal(strategyCurrency({ symbol: 'BTC/USDT:USDT@okx:swap' }), 'USDT')
  assert.equal(strategyCurrency({ market_category: 'USStock', symbol: 'universe:POOL' }), 'USD')
  assert.equal(strategyCurrency({ symbol: '09636.HK' }), 'HKD')
  assert.equal(strategyCurrency({ trading_config: { market: 'ChinaStock' } }), 'CNY')
  assert.equal(strategyCurrency({ exchange_id: 'alpaca', market: 'HKStock' }), 'HKD')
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
