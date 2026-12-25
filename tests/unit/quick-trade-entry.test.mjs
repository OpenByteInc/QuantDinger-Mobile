import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import messages from '../../src/locales/exchange-account-errors.js'
import protection from '../../src/locales/quick-trade-protection.js'
import { quickOrderMessage } from '../../src/utils/quickOrderMessage.js'

const source = readFileSync(new URL('../../src/components/ChartTradePanel.vue', import.meta.url), 'utf8')
const script = source.split('<script>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
const panel = vm.runInNewContext(script.replace('export default', 'panel ='), {
  AccountSyncStatus: {}, AppPagination: {}, ExchangeLogo: {}, StockTradePanel: {},
  ForthrightFuturesPanel: {}, TradeOptionPicker: {}, quickOrderMessage,
  buildOrder: () => ({}), validateOrder: () => null,
  quickTradeApi: { placeOrder: async () => { throw new Error("WebSocket order rejected: {'code': -4411, 'rateLimits': []}") } }
})

test('a stopped lookup has a localized history label in every language', () => {
  for (const dict of Object.values(protection)) {
    const label = panel.methods.statusText.call({ $t: key => dict[key] }, 'expired')
    assert.ok(label && label !== 'expired')
  }
})

for (const [lang, dict] of Object.entries(messages)) {
  test(lang + ' translates order hints and strips exchange diagnostics', () => {
    const t = key => dict[key] || key
    const cases = [
      [{ message: "order rejected: {'code': -4411, 'rateLimits': []}" }, 'binanceTradFiAgreement'],
      [{ backendMessage: 'HTTP 400: {"code":-1121}' }, 'symbolUnavailable'],
      [{ response: { data: { error_hint: 'quickTrade.errorHints.demoSymbolUnavailable', msg: 'Invalid symbol.' } } }, 'demoSymbolUnavailable'],
      [{ orderHint: 'quickTrade.errorHints.sizingUnavailable' }, 'sizingUnavailable'],
      [{ message: 'WebSocket order rejected | debug: du' }, 'checkOrderStatus']
    ]
    for (const [error, expected] of cases) {
      const message = quickOrderMessage(error, t)
      assert.ok(message)
      assert.equal(message, dict['quickTrade.errorHints.' + expected])
      assert.doesNotMatch(message, /quickTrade|HTTP|rateLimits|debug|WebSocket/)
    }
  })
}

test('spot sells remain available and a stale account cannot block a new pair', () => {
  const state = { marketType: 'spot', activeOrderSide: 'buy', $t: k => k,
    quickTradeStore: { balance: { entry_error_hint: 'quickTrade.errorHints.demoSymbolUnavailable' } },
    accountDataCurrent: true }
  state.balance = panel.computed.balance.call(state)
  assert.ok(panel.computed.entryHint.call(state))
  state.activeOrderSide = 'sell'
  assert.equal(panel.computed.entryHint.call(state), '')
  state.marketType = 'swap'
  assert.ok(panel.computed.entryHint.call(state))
  state.activeOrderSide = 'buy'
  assert.ok(panel.computed.entryHint.call(state))
  state.accountDataCurrent = false
  state.balance = panel.computed.balance.call(state)
  assert.equal(panel.computed.entryHint.call(state), '')
})

test('an exchange refusal appears inline without a second toast and releases the pending state', async () => {
  const dict = messages['zh-CN']
  let scrolled = 0
  const state = { isCrypto: true, marketType: 'swap', contextKey: 'current', $t: key => dict[key],
    availableForSide: () => 200, positionSizeForSide: () => 0, $nextTick: fn => fn(),
    $refs: { orderNotice: { scrollIntoView: () => { scrolled++ } } } }
  await panel.methods.submitOrder.call(state, 'buy')
  assert.equal(state.orderError, dict['quickTrade.errorHints.binanceTradFiAgreement'])
  assert.equal(state.submitting, false)
  assert.equal(scrolled, 1)
})
