import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { parseFlag } from '../../src/utils/flags.js'
import { formatCreditBalance } from '../../src/utils/creditBalance.js'

const source = readFileSync(new URL('../../src/views/profile/Credits.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'result =')
const component = vm.runInNewContext(script, { result: null, parseFlag, formatCreditBalance, AppPagination: {}, visaLogo: '', mastercardLogo: '' })

test('mobile top-up amount accepts only positive integers within both limits', () => {
  const context = { topup: { enabled: true, min_usd: 10, max_usd: 1000, credits_per_usd: 500 } }
  for (const amount of ['', null, -1, 0, 9, 1001, 9.99, 10.01, 20.5, '20.00', '1e2', 1000.01, '10.001', Infinity]) {
    context.topupAmount = amount
    assert.equal(component.computed.validTopup.call(context), false)
  }
  for (const [amount, credits] of [[10, 5000], [21, 10500], [1000, 500000]]) {
    context.topupAmount = amount
    context.validTopup = component.computed.validTopup.call(context)
    assert.equal(component.computed.topupCredits.call(context), credits)
  }
})

test('membership and credit offers are selected independently', () => {
  const context = {
    plans: { yearly: { duration_days: 365, strategy_limit: 5, is_popular: 'false' }, pack: { product_type: 'credits', credits_once: 10000 } },
    productType: 'membership', planName: key => key, planDescription: () => '', strategyLimit: () => null
  }
  assert.equal(component.computed.planItems.call(context).map(p => p.key).join(','), 'yearly')
  assert.equal(component.computed.planItems.call(context)[0].popular, false)
  context.productType = 'credits'
  assert.equal(component.computed.planItems.call(context).map(p => p.key).join(','), 'pack')
  assert.equal(component.methods.strategyLimit({ product_type: 'credits', strategy_limit: 10 }), null)
})

test('custom top-up sends a fixed amount to the payment picker', () => {
  let purchase
  const context = { validTopup: true, topupAmount: 20, topup: { stripe_enabled: true }, $t: key => key, handlePurchase: plan => { purchase = plan } }
  component.methods.purchaseTopup.call(context)
  context.topupAmount = 99
  assert.equal(purchase.key, 'credits_custom')
  assert.equal(purchase.amount_usd, '20')
  assert.equal(purchase.raw.stripe_enabled, true)
})

test('typed and pasted non-integer values are rejected without changing the amount', () => {
  const context = { topupAmount: '20' }
  for (const value of ['20.5', '-20', '2e2', '+20', '1,000']) {
    const event = { target: { value } }
    component.methods.onTopupAmountInput.call(context, event)
    assert.equal(context.topupAmount, '20')
    assert.equal(event.target.value, '20')
  }
  for (const value of ['', '21', '1000']) {
    component.methods.onTopupAmountInput.call(context, { target: { value } })
    assert.equal(context.topupAmount, value)
  }
})

test('credit balances display exactly two decimals with thousands separators', () => {
  assert.equal(component.methods.formatCreditBalance('3463.369'), '3,463.37')
  assert.equal(component.methods.formatCreditBalance(0), '0.00')
  assert.equal(component.methods.formatCreditBalance(32.5), '32.50')
  assert.equal(component.methods.formatCreditBalance(-12.345), '-12.35')
})
