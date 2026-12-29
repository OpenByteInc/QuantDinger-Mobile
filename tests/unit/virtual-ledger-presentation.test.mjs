import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import messages from '../../src/locales/live-detail.js'
import { translateStrategyRuntimeMessage } from '../../src/utils/strategyLogs.js'
import { strategyStopPending } from '../../src/utils/strategyCommandPolling.js'
import { strategyTotalPnl, strategyCurrency } from '../../src/utils/strategyDisplay.js'

test('market data failures are readable in each mobile locale without losing unknown codes', () => {
  const codes = 'region_restricted proxy_failure symbol_not_found rate_limited incomplete_market_data exchange_unavailable unsupported_timeframe no_market_data'.split(' ')
  for (const locale of Object.values(messages)) {
    const translate = key => key.split('.').slice(1).reduce((value, name) => value?.[name], locale) || key
    for (const code of codes) {
      assert.ok(locale.marketData[code])
      assert.equal(translateStrategyRuntimeMessage('marketData.' + code, translate), locale.marketData[code])
    }
    assert.equal(translateStrategyRuntimeMessage('marketData.unknown', translate), 'marketData.unknown')
  }
})

test('the stale price error is readable in each mobile locale', () => {
  for (const locale of Object.values(messages)) {
    const text = translateStrategyRuntimeMessage('live_price_stale', key => locale[key.replace('live_detail.', '')])
    assert.equal(text, locale.staleQuote)
    assert.notEqual(text, 'live_price_stale')
  }
})

const source = readFileSync(new URL('../../src/views/trading/StrategyDetail.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'globalThis.component =')
const context = vm.createContext({ AppPagination: {}, RunShare: {}, InvestmentSettings: {}, InvestmentHealth: {}, InvestmentHistory: {}, InvestmentDeleteSheet: {}, StrategyReviewAssistant: {}, strategyStopPending, strategyTotalPnl, strategyCurrency })
vm.runInContext(script, context)
const options = context.component
function instance() {
  const view = { ...options.methods, $t: key => messages['zh-CN'][key.replace('live_detail.', '')] || key }
  return view
}

test('settlement keeps totals visible and all fee rows available without negative zero', () => {
  const view = { ...instance(), costSummary: { gross_realized_pnl: -165.8, opening_commission: 0, closing_commission: 0, regulatory_payment: -0.03, net_realized_pnl: -165.83 } }
  view.settlementItems = options.computed.settlementItems.call(view)
  const totals = options.computed.settlementTotals.call(view)
  const breakdown = options.computed.settlementBreakdown.call(view)
  assert.equal(totals.map(item => item.key).join(), 'gross,net')
  assert.equal(breakdown.length + totals.length, view.settlementItems.length)
  assert.equal(breakdown.find(item => item.key === 'open').value, view.money(0))
  assert.equal(breakdown.find(item => item.key === 'regulatory').value, view.money(-0.03))
})

test('compact strategy logs keep original broker evidence and unknown messages intact', () => {
  const raw = 'Broker order status: exchange=alpaca, symbol=INTC, status=filled, filled=13.878418575, pending_id=595897'
  context.translateStrategyRuntimeMessage = translateStrategyRuntimeMessage
  const view = { ...instance(), logPage: 1, pageSize: 10, filteredLogs: [{ message: raw }, 'Unrecognized record'], $te: () => false }
  view.$t = (key, values) => key === 'live_detail.brokerStatus' ? [values.symbol, values.status, values.filled].join(' ') : key
  const [broker, unknown] = options.computed.pagedLogs.call(view)
  assert.equal(broker.summary, 'INTC filled 13.878418575')
  assert.equal(broker.details, raw)
  assert.equal(unknown.summary, 'Unrecognized record')
  assert.equal(unknown.details, '')
})

test('close confirmation separates virtual settlement and live orders and stays on the same strategy', async () => {
  const prompts = []
  const submissions = []
  const view = {
    ...instance(), componentActive: true, strategyId: 3, isRunning: false,
    strategy: { id: 3, status: 'stopped', execution_mode: 'signal', desired_runtime_epoch: 1 },
    isLiveStrategy: false, executionMode: 'signal',
    submitStop: close => submissions.push(close)
  }
  context.showConfirmDialog = async prompt => prompts.push(prompt)
  context.strategyApi = { getDetail: async () => ({ data: { ...view.strategy } }) }
  await view.confirmStop(true)
  assert.equal(prompts[0].message, messages['zh-CN'].confirmVirtualSettlement)
  assert.equal(prompts[0].title, messages['zh-CN'].settleVirtual)
  view.executionMode = 'live'
  view.isLiveStrategy = true
  view.isRunning = true
  view.strategy = { id: 3, status: 'running', execution_mode: 'live', desired_runtime_epoch: 2 }
  await view.confirmStop(true)
  assert.equal(prompts[1].message, 'trading.confirm_stop_close_msg')
  context.showConfirmDialog = async () => { view.strategyId = 4 }
  await view.confirmCloseRetained()
  assert.deepEqual(submissions, [true, true])
})

for (const alreadyRefreshed of [true, false]) {
  test(`a restart invalidates the old confirmation with local refresh = ${alreadyRefreshed}`, async () => {
    const calls = []
    const view = {
      ...instance(), componentActive: true, strategyId: 3, isRunning: true, executionMode: 'signal',
      strategy: { id: 3, desired_runtime_epoch: 5, status: 'running', execution_mode: 'signal' },
      load: async () => calls.push('reload'), submitStop: () => calls.push('stop')
    }
    const next = { ...view.strategy, desired_runtime_epoch: 6 }
    context.showConfirmDialog = async () => { if (alreadyRefreshed) view.strategy = next }
    context.strategyApi = { getDetail: async () => { calls.push('read'); return { data: next } } }
    context.showToast = notice => calls.push(notice.message)
    await view.confirmStop(false)
    assert.deepEqual(calls, [...(alreadyRefreshed ? [] : ['read']), messages['zh-CN'].runtimeChanged, 'reload'])
    assert.equal(view.actionLoading, false)
  })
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

test('overview uses settled fills after fees, even if orders were grouped or only partly loaded', () => {
  const view = {
    ...instance(),
    strategy: { initial_capital: 100 },
    performance: {}, equityPoints: [], runtimeHealth: {},
    executionTrades: [
      { type: 'close_long', profit: 0.1, net_pnl: -0.1 },
      { type: 'close_short', profit: 0.3, net_pnl: 0 },
      { type: 'reduce_long', profit: 0.5, net_pnl: 0.2 },
      { type: 'open_short', profit: 1 },
      { type: 'bad_debt', profit: 1 }
    ]
  }
  const summary = () => options.computed.performanceSummary.call(view)
  assert.equal(summary().wins, 1)
  assert.equal(summary().completedTrades, 3)
  view.tradeStats = { completed_trades: 120, wins: 57 }
  assert.equal(summary().completedTrades, 120)
  assert.equal(summary().winRate, 47.5)
  view.tradeStats = { completed_trades: 0, wins: 0 }
  assert.equal(summary().completedTrades, 0)
  view.tradeStats = { completed_trades: 1, wins: 57 }
  assert.equal(summary().completedTrades, 3)
  view.ledgerFailed = true
  assert.equal(summary().completedTrades, null)
})

test('missing values in a strategy snapshot do not manufacture equity, P&L or drawdown', () => {
  const view = { ...instance(), strategy: { market: 'USStock' }, performance: {}, equityPoints: [], runtimeHealth: {}, executionTrades: [] }
  const summary = () => options.computed.performanceSummary.call(view)
  assert.equal(options.computed.currency.call(view), 'USD')
  for (const key of ['capital', 'netPnl', 'latestEquity', 'totalReturnPct', 'maxDrawdownPct', 'grossExposure']) {
    assert.equal(summary()[key], null, key)
  }
  view.performance.latest_equity = 120
  assert.equal(summary().latestEquity, 120)
  assert.equal(summary().netPnl, null)
  view.performance = {}
  view.strategy.initial_capital = 100
  assert.equal(summary().latestEquity, null)
  view.strategy.net_pnl = 0
  assert.equal(summary().latestEquity, 100)
  assert.equal(summary().totalReturnPct, 0)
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
