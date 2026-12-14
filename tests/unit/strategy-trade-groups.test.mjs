import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { normalizeStrategyTrade, strategyExecutions } from '../../src/utils/strategyTrades.js'
import locales from '../../src/locales/live-detail.js'

const source = await readFile(new URL('../../src/api/index.js', import.meta.url), 'utf8')
const ledgerMethod = source.slice(source.indexOf('  getTradeLedger:'), source.indexOf('  getPositions:', source.indexOf('  getTradeLedger:')))

test('order summaries retain original fills and do not double count execution statistics', () => {
  const input = { id: 'order:3', amount: '14.262447963', price: '60.189483', children: [
    { id: 1, amount: '6', price: '60.186667', profit: '-2', type: 'close_long' },
    { id: 2, amount: '7', price: '60.199001', profit: '3', type: 'close_long' },
    { id: 3, amount: '1.262447963', price: '60.199997', profit: '1', type: 'close_long' }
  ] }
  const order = normalizeStrategyTrade(input)
  assert.equal(order.quantity, 14.262447963)
  assert.equal(order.trade_price, 60.189483)
  assert.deepEqual(order.children.map(fill => fill.quantity), [6, 7, 1.262447963])
  const rows = strategyExecutions([order, normalizeStrategyTrade({ id: 4, profit: '-5' })])
  assert.deepEqual(rows.map(row => row.id), [1, 2, 3, 4])
  assert.equal(rows.reduce((sum, row) => sum + row.pnl, 0), -3)
  assert.equal(input.children[0].quantity, undefined)
})

test('missing financial values remain unknown while confirmed zero is preserved', () => {
  const row = normalizeStrategyTrade({ price: null, amount: null, commission: null, profit: null })
  for (const key of ['trade_price', 'quantity', 'commission', 'pnl', 'value']) assert.equal(row[key], null)
  assert.equal(normalizeStrategyTrade({ commission: 0, profit: 0 }).commission, 0)
  assert.equal(normalizeStrategyTrade({ commission: 0, profit: 0 }).pnl, 0)
})

test('ledger grouping is opt-in and preserves server settlement and fill metadata', async () => {
  const calls = []
  const summary = { net_realized_pnl: 12 }
  const tradeStats = { completed_trades: 2, wins: 1, win_rate: 0.5 }
  const api = vm.runInNewContext(`({ ${ledgerMethod} })`, {
    http: { get: async (url, options) => {
      calls.push({ url, params: options.params })
      return { code: 1, data: { trades: [{ id: 'order:3', fill_count: 2, children: [{ id: 1, amount: '6' }, { id: 2, amount: '7' }] }], cost_summary: summary, trade_stats: tradeStats } }
    } },
    unwrapItems: (payload, key) => payload[key],
    normalizeTrade: normalizeStrategyTrade
  })
  await api.getTradeLedger(7)
  assert.equal(calls[0].params.group_by, undefined)
  const result = await api.getTradeLedger(7, 100, { group_by: 'order' })
  assert.equal(calls[1].params.group_by, 'order')
  assert.equal(result.data.items[0].children[1].quantity, 7)
  assert.equal(result.data.cost_summary, summary)
  assert.equal(result.data.trade_stats, tradeStats)
})

test('all mobile languages describe expandable fills', () => {
  for (const locale of Object.values(locales)) {
    assert.match(locale.fillCount, /\{count\}/)
    assert.match(locale.recordCount, /\{count\}/)
    assert.ok(locale.partialFill)
  }
})
