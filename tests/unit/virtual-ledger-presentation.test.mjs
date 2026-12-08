import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import messages from '../../src/locales/live-detail.js'

const source = readFileSync(new URL('../../src/views/trading/StrategyDetail.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'globalThis.component =')
const context = vm.createContext({ AppPagination: {}, StrategyReviewAssistant: {} })
vm.runInContext(script, context)
const options = context.component
function instance() {
  const view = { ...options.methods, $t: key => messages['zh-CN'][key.replace('live_detail.', '')] || key }
  return view
}

test('settlement shows deficit adjustment separately and retains authoritative net PnL', () => {
  const view = instance()
  view.costSummary = { gross_realized_pnl: -110, opening_commission: 2, closing_commission: 3, funding_payment: -5, account_adjustment: 20, net_realized_pnl: -100 }
  const items = options.computed.settlementItems.call(view)
  assert.equal(items.find(item => item.key === 'adjustment').label, '模拟账户调整')
  assert.equal(items.find(item => item.key === 'adjustment').tone, '')
  assert.equal(items.at(-1).value, view.signedMoney(-100))
  assert.equal(items.find(item => item.key === 'funding').value, view.signedMoney(-5))
  for (const value of [undefined, null, 0, '0', 'invalid']) {
    view.costSummary = { account_adjustment: value }
    assert.equal(options.computed.settlementItems.call(view).some(item => item.key === 'adjustment'), false)
  }
})

test('deficit credits do not count as profitable trades or completed exits', () => {
  const view = instance()
  const adjustment = { type: 'bad_debt', profit: 20, net_pnl: 20 }
  assert.equal(view.tradeTypeText(adjustment), '模拟穿仓余额调整')
  assert.equal(view.isExitTrade(adjustment), false)
  view.executionTrades = [{ type: 'close_long', profit: -120 }, adjustment]
  view.strategy = { initial_capital: 100 }
  view.performance = { latest_equity: 0 }
  view.equityPoints = [{ value: 100 }, { value: 0 }]
  view.curveMaxDrawdown = 100
  view.runtimeHealth = {}
  const summary = options.computed.performanceSummary.call(view)
  assert.equal(summary.completedTrades, 1)
  assert.equal(summary.wins, 0)
  assert.equal(summary.winRate, 0)
  assert.equal(summary.latestEquity, 0)
  assert.equal(summary.netPnl, -100)
  assert.equal(view.isExitTrade({ type: 'liquidation' }), true)
  assert.equal(view.tradeReasonText({ type: 'close_long', close_reason: 'liquidation' }), '强制平仓')
})

test('all mobile languages explain simulated adjustments and forced exits', () => {
  for (const [locale, copy] of Object.entries(messages)) {
    for (const key of ['accountAdjustment', 'badDebt', 'accountAdjustmentHint', 'reasonLiquidation']) {
      assert.ok(copy[key], `${locale}: ${key}`)
      if (locale !== 'en-US') assert.notEqual(copy[key], messages['en-US'][key])
    }
  }
})
