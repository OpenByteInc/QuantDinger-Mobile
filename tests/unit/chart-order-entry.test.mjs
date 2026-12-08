import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const source = name => readFileSync(new URL(`../../src/${name}`, import.meta.url), 'utf8')
const chart = source('views/indicator/Chart.vue')
const panel = source('components/ChartTradePanel.vue')
const stock = source('components/StockTradePanel.vue')
const method = text => new Function(`return async function(side) {${text.match(/async openOrder\(side\) \{([\s\S]*?)\n    \},/)[1]}}`)()

test('fullscreen direction entry exits before focusing and scrolling the existing ticket', async () => {
  const calls = [], expanded = { value: true }
  const tradePanel = { value: { canOpenOrder: true, openOrder: async side => { assert.equal(expanded.value, false); calls.push(side) } } }
  const tradeSection = { value: { scrollIntoView: value => calls.push(value.block) } }
  const body = chart.match(/async function openTrade\(side\)\{([\s\S]*?)\n\}/)[1]
  const open = new Function('tradePanel', 'expanded', 'nextTick', 'tradeSection', `return async function(side) {${body}}`)(tradePanel, expanded, async () => calls.push('tick'), tradeSection)
  await open('sell')
  assert.deepEqual(calls, ['tick', 'sell', 'start'])
  calls.length = 0
  expanded.value = true
  tradePanel.value.canOpenOrder = false
  await open('buy')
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
