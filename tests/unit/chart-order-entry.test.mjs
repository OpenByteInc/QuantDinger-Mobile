import assert from 'node:assert/strict'
import { exchangeEnvironmentKey } from '../../src/utils/accountEnvironment.js'
import { chartAccount } from '../../src/utils/tradeOrder.js'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const source = name => readFileSync(new URL(`../../src/${name}`, import.meta.url), 'utf8')
const chart = source('views/indicator/Chart.vue')
const panel = source('components/ChartTradePanel.vue')
const stock = source('components/StockTradePanel.vue')
const method = text => new Function(`return async function(side) {${text.match(/async openOrder\(side\) \{([\s\S]*?)\n    \},/)[1]}}`)()

test('fullscreen direction entry exits before focusing and scrolling the existing ticket', async () => {
  const calls = [], tradeSheet = { value: false }, expanded = { value: true }
  const tradePanel = { value: { canOpenOrder: true, openOrder: async side => { assert.equal(expanded.value, false); calls.push(side) } } }
  const tradeSection = { value: { scrollIntoView: value => calls.push(value.block) } }
  const body = chart.match(/async function openTrade\(side\)\{([\s\S]*?)\n\}/)[1]
  const available = { value: true }, orderSide = { value: 'buy' }
  const open = new Function('canEnterOrder', 'orderSide', 'tradePanel', 'expanded', 'nextTick', 'tradeSection', 'tradeSheet', `return async function(side) {${body}}`)(available, orderSide, tradePanel, expanded, async () => calls.push('tick'), tradeSection, tradeSheet)
  await open('sell')
  assert.equal(tradeSheet.value, true)
  assert.equal(orderSide.value, 'sell')
  tradeSheet.value = false
  assert.deepEqual(calls, ['tick', 'sell', 'start'])
  calls.length = 0
  expanded.value = true
  available.value = false
  tradePanel.value.canOpenOrder = false
  await open('buy')
  assert.equal(tradeSheet.value, false)
  assert.equal(expanded.value, true)
  assert.deepEqual(calls, [])
})

test('crypto direction changes preserve drafts and never submit an order', async () => {
  const draft = { price: '45000', buy_quantity: '0.1', sell_quantity: '0.2' }
  let focused = 0
  const vm = { canOpenOrder: true, isCrypto: true, form: draft, activeOrderSide: 'buy', $nextTick: async () => {}, $refs: { orderForm: { focus: () => focused++ } }, submitOrder: () => assert.fail('entry must not trade') }
  await method(panel).call(vm, 'sell')
  assert.equal(vm.activeOrderSide, 'sell')
  assert.deepEqual(vm.form, draft)
  assert.equal(focused, 1)
  vm.canOpenOrder = false
  await method(panel).call(vm, 'buy')
  assert.equal(vm.activeOrderSide, 'sell')
  vm.canOpenOrder = true
  await method(panel).call(vm, 'invalid')
  assert.equal(vm.activeOrderSide, 'sell')
})

test('stock and crypto parent forward direction only to the selected broker panel', async () => {
  const sides = []
  const broker = { openOrder: side => sides.push(side) }
  await method(panel).call({ canOpenOrder: true, isCrypto: false, $nextTick: async () => {}, $refs: { brokerPanel: broker } }, 'sell')
  const vm = { busy: false, brokerBusy: false, $nextTick: async () => {}, $refs: { alpacaPanel: broker }, submit: () => assert.fail('entry must not trade') }
  await method(stock).call(vm, 'buy')
  assert.deepEqual(sides, ['sell', 'buy'])
  vm.brokerBusy = true
  await method(stock).call(vm, 'sell')
  assert.deepEqual(sides, ['sell', 'buy'])
})

for (const name of ['ForthrightFuturesPanel', 'AlpacaTradePanel']) {
  test(`${name} entry selects direction without invoking the order API`, () => {
    const text = source(`components/${name}.vue`)
    const body = text.match(/function openOrder\(side\) \{([\s\S]*?)\n\}/)[1]
    const busy = { value: false }, activeOrderSide = { value: 'buy' }, activeTab = { value: 'positions' }, form = { side: 'buy', quantity: '2' }
    const open = new Function('busy', 'activeOrderSide', 'activeTab', 'form', `return function(side) {${body}}`)(busy, activeOrderSide, activeTab, form)
    open('sell')
    assert.equal(name === 'AlpacaTradePanel' ? form.side : activeOrderSide.value, 'sell')
    assert.equal(form.quantity, '2')
    busy.value = true
    open('buy')
    assert.equal(name === 'AlpacaTradePanel' ? form.side : activeOrderSide.value, 'sell')
  })
}

test('opening a chart never selects an unrelated exchange, account or product', () => {
  const demo = { id: 4, exchange_id: 'okx', market_scope: 'both' }
  const spot = { id: 9, exchange_id: 'OKX', market_scope: 'spot' }
  assert.equal(chartAccount([demo], 'binance', 'spot', undefined, 4), null)
  assert.equal(chartAccount([demo, spot], 'okx', 'spot'), null)
  assert.equal(chartAccount([demo, spot], 'okx', 'swap', '9'), null)
  assert.equal(chartAccount([demo, spot], 'okx', 'spot', '9', 4), spot)
  assert.equal(chartAccount([demo, spot], 'okx', 'spot', null, 4), demo)
  assert.equal(chartAccount([demo, spot], 'okx', 'swap'), demo)
  assert.match(chart, /<section v-if="tradeSheet"[^>]*>\s*<ChartTradePanel/)
})

test('trade warnings use explicit account environment, never the display name', () => {
  assert.equal(exchangeEnvironmentKey({ environment: 'sandbox' }), 'broker_mobile.sandbox')
  assert.equal(exchangeEnvironmentKey({ environment: 'paper' }), 'broker_mobile.paper')
  assert.equal(exchangeEnvironmentKey({ enable_demo_trading: true }), 'credentials.environment_demo')
  assert.equal(exchangeEnvironmentKey({ is_testnet: true }), 'credentials.environment_testnet')
  for (const account of [{ name: 'Demo' }, { environment: 'live', is_testnet: true }, { environment: 'unknown' }]) {
    assert.equal(exchangeEnvironmentKey(account), 'credentials.environment_live')
  }
})
