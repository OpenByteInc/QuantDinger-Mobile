import assert from 'node:assert/strict'
import test from 'node:test'

import messages from '../../src/locales/strategy-runtime.js'
import { translateStrategyRuntimeMessage } from '../../src/utils/strategyLogs.js'
import entryMessages from '../../src/locales/exchange-account-errors.js'

test('Binance agreement warnings stay readable without masking unrelated close failures', () => {
  const raw = "Exchange order failed (binance XAU/USDT open_long): WebSocket order rejected: {'code': -4411, 'rateLimits': []}"
  const close = 'Exchange order failed (binance BTC/USDT close_long): ReduceOnly Order is rejected'
  for (const dict of Object.values(entryMessages)) {
    const t = key => dict[key] || key
    const expected = dict['quickTrade.errorHints.binanceTradFiAgreement']
    assert.ok(expected)
    assert.equal(translateStrategyRuntimeMessage(raw, t), expected)
    assert.equal(translateStrategyRuntimeMessage('Order rejected', t, {
      category: 'exchange_rejected', technical_detail: raw
    }), expected)
    assert.notEqual(translateStrategyRuntimeMessage(close + ' | debug: -4411', t), expected)
  }
})

test('runtime failures retain the actual cause and replay notices are localized', () => {
  const key = 'strategyV2.rebalanceReplaySkipped'
  for (const locale of Object.keys(messages)) {
    const translate = value => messages[locale][value] || value
    const raw = 'Runtime cycle failed: strategyV2.rebalanceBatchClosed'
    assert.match(translateStrategyRuntimeMessage(raw, translate), /strategyV2.rebalanceBatchClosed/)
    const multiline = 'Runtime cycle failed: example error\ncontext detail'
    assert.match(translateStrategyRuntimeMessage(multiline, translate), /example error\ncontext detail/)
    assert.equal(translateStrategyRuntimeMessage(raw, value => value), raw)
    assert.ok(messages[locale][key])
    const replay = translateStrategyRuntimeMessage(`${key}:2026-11-25T14:35:49Z`, translate)
    assert.ok(replay.includes(messages[locale][key]))
    assert.ok(replay.includes('2026-11-25T14:35:49Z'))
  }
})

const render = (locale, message, exchangeError) => translateStrategyRuntimeMessage(message, (key, params = {}) => {
  let value = messages[locale][key] || key
  for (const [name, replacement] of Object.entries(params)) {
    value = value.replaceAll(`{${name}}`, String(replacement))
  }
  return value
}, exchangeError)

test('localizes invalid Binance symbols without implying an exchange submission', () => {
  const raw = 'Leverage or margin-mode setup failed for XAUT/USDT: Binance margin mode setup failed: Binance HTTP 400: {"code":-1121,"msg":"Invalid symbol."}'
  for (const locale of Object.keys(messages)) {
    const localized = render(locale, raw)
    assert.notEqual(localized, raw)
    assert.match(localized, /XAUT\/USDT/)
  }
  assert.match(render('zh-CN', raw), /订单未提交/)
})

test('localizes queued orders and position-mode requirements', () => {
  const queued = 'Order queued: open_long XAUT/USDT quantity=0.2294 pending_id=154712 client_order_id=test'
  assert.match(render('zh-CN', queued), /本地执行队列/)
  assert.match(render('en-US', queued), /not yet confirmed by the exchange/)

  const modeError = 'strategyV2.dualDirectionHedgeModeRequired:binance_one_way_mode'
  assert.match(render('zh-CN', modeError), /双向持仓模式/)
  assert.match(render('en-US', modeError), /Hedge Mode/)
})

test('localizes common exchange failures while keeping raw details separate', () => {
  const examples = [
    [
      'Auto-stopped (position_sync_binance): Binance HTTP 401: {"code":-2015,"msg":"Invalid API-key, IP, or permissions for action"}',
      /自动停止/
    ],
    [
      'Exchange order failed (gate BTC/USDT close_short): Gate HTTP 400: {"label":"MARKET_PRICE_TOO_DEVIATED","message":"price deviates too much"}',
      /价格保护/
    ],
    [
      'Exchange order failed (gate BTC/USDT open_short): Gate HTTP 400: {"label":"INSUFFICIENT_AVAILABLE","message":"margin 950 while available 800"}',
      /余额或保证金不足/
    ]
  ]
  for (const [raw, expected] of examples) {
    const localized = render('zh-CN', raw)
    assert.notEqual(localized, raw)
    assert.match(localized, expected)
  }

  const structured = {
    category: 'order_size',
    exchange: 'okx',
    context: 'okx BTC/USDT open_long'
  }
  const localized = translateStrategyRuntimeMessage(
    'future backend wording',
    (key, params = {}) => {
      let value = messages['en-US'][key] || key
      for (const [name, replacement] of Object.entries(params)) value = value.replaceAll(`{${name}}`, String(replacement))
      return value
    },
    structured
  )
  assert.equal(localized, 'The order size for BTC/USDT does not meet the requirements of okx.')
})

test('order summaries use the venue minimum and keep zero-quantity exits separate', () => {
  const context = 'gate PYTH/USDT close_long'
  const raw = `Exchange order failed (${context}): Gate WebSocket order rejected: ` +
    "{'header': {'x_gate_ratelimit_limit': 10}, 'data': {'errs': {'label': 'INVALID_PARAM_VALUE', " +
    "'message': 'Your order size 2.7851824 USDT is too small. The minimum is 3 USDT'}}}" +
    '; actual notional is about 2.8207 USDT; minimum notional is about 3.0000 USDT at the current price'
  const structured = { category: 'order_size', exchange: 'gate', context, technical_detail: raw }
  const skipped = 'Close skipped: invalid amount; actual order quantity is 0; minimum notional is about 3.0000 USDT ' +
    'at the current price for PYTH/USDT close_long (no position after sync; check exchange/DB alignment)'
  for (const locale of Object.keys(messages)) {
    const summary = render(locale, raw)
    assert.match(summary, /PYTH\/USDT/)
    assert.match(summary, /3 USDT/)
    assert.doesNotMatch(summary, /close_long|INVALID_PARAM_VALUE|2\.8207|\{\w+\}/)
    assert.equal(render(locale, 'Order failed', structured), summary)
    const empty = render(locale, skipped)
    assert.match(empty, /PYTH\/USDT/)
    assert.doesNotMatch(empty, /USDT at|3\.0000|close_long|invalid amount/)
  }
  assert.equal(render('zh-CN', raw), 'PYTH/USDT 订单金额低于最低交易额 3 USDT，未成交。')
  assert.doesNotMatch(render('zh-CN', raw, { ...structured, category: 'transport' }), /最低交易额|未成交/)
  assert.equal(render('zh-CN', skipped), 'PYTH/USDT 暂无可平仓数量，已跳过本次平仓。')
  assert.equal(render('en-US', raw.replaceAll('USDT', 'USDC').replace('3 USDC', '5 USDC')),
    'The PYTH/USDC order was below the 5 USDC minimum and did not fill.')
})

test('a sizing estimate alone does not establish a minimum order rejection', () => {
  const raw = 'Exchange order failed (gate PYTH/USDT close_long): too many decimals; ' +
    'actual notional is about 2.8207 USDT; minimum notional is about 3.0000 USDT at the current price'
  assert.equal(render('zh-CN', raw), 'PYTH/USDT 的订单数量或金额不符合 gate 的要求。')
})
