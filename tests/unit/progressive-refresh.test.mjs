import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { progressiveRefresh } from '../../src/utils/progressiveRefresh.js'

test('a slow history request does not delay balances or positions', async () => {
  let finish
  const displayed = []
  const done = progressiveRefresh([
    { load: () => new Promise(resolve => { finish = resolve }), apply: () => displayed.push('history') },
    { load: async () => 1, apply: () => displayed.push('positions') }
  ])
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.deepEqual(displayed, ['positions'])
  finish()
  await done
  assert.deepEqual(displayed, ['positions', 'history'])
})

test('account switch discards stale successes and failures', async () => {
  let finish, current = true
  const displayed = []
  const done = progressiveRefresh([{ load: () => new Promise(resolve => { finish = resolve }), apply: value => displayed.push(value) }], () => current)
  current = false
  finish('old account')
  await done
  assert.deepEqual(displayed, [])
})

const source = fs.readFileSync(new URL('../../src/components/ChartTradePanel.vue', import.meta.url), 'utf8')
const refreshMethod = source.slice(source.indexOf('    async refreshTradeData('), source.indexOf('    orderBookFeedContext()'))
function panel() {
  const pending = [], displayed = []
  const api = {
    getBalance: async () => ({ data: {} }),
    getHistory: async () => ({ data: [] }),
    getPosition: () => new Promise(resolve => pending.push(resolve)),
    getPositionHistory: async () => ({ data: { supported: true, positions: [] } })
  }
  const vm = {
    selectedCredentialId: 17, selectedCredential: {}, marketType: 'swap', normalizedSymbol: 'BTC/USDT',
    isCrypto: true, refreshing: false, requestId: 0, contextKey: '', refreshContextVersion: 0,
    appliedRefreshVersions: {}, dataSignatures: {},
    resetHistoryPagination() {}, resetMarketOrderConfirmations() {}, pruneMarketOrderConfirmations() {},
    updateStoreIfChanged: (_name, value, setter) => setter(value),
    quickTradeStore: { setBalance() {}, setHistory() {}, setPositions: value => displayed.push(value) }
  }
  vm.refreshTradeData = new Function('progressiveRefresh', 'quickTradeApi', 'balanceIssue',
    `return ({${refreshMethod}}).refreshTradeData`)(progressiveRefresh, api, () => null)
  return { vm, pending, displayed, api }
}

test('an action discards pre-action positions even while its fresh query is pending', async () => {
  const { vm, pending, displayed } = panel()
  const first = vm.refreshTradeData({ freshPositions: true })
  const next = vm.refreshTradeData({ freshPositions: true })
  pending[0]({ data: ['filled-position'] })
  await first
  assert.deepEqual(displayed.at(-1), [])
  assert.equal(vm.refreshing, true)
  pending[1]({ data: ['latest-position'] })
  await next
  assert.deepEqual(displayed.at(-1), ['latest-position'])
  assert.equal(vm.refreshing, false)
})

test('an action invalidates older balance errors while fresh account data is pending', async () => {
  const { vm, pending, api } = panel()
  const balances = []
  vm.$t = key => key
  api.getBalance = () => new Promise((resolve, reject) => balances.push({ resolve, reject }))
  const before = vm.refreshTradeData()
  const after = vm.refreshTradeData({ freshPositions: true })
  balances[0].reject(new Error('old request failed'))
  pending[0]({ data: ['pre-action'] })
  await before
  assert.equal(vm.dataError, '')
  assert.equal(vm.refreshing, true)
  balances[1].resolve({ data: { available: 100 } })
  pending[1]({ data: [] })
  await after
  assert.equal(vm.balanceReady, true)
  assert.equal(vm.refreshing, false)
})

test('a late earlier response cannot overwrite newer confirmed positions', async () => {
  const { vm, pending, displayed } = panel()
  const first = vm.refreshTradeData({ freshPositions: true })
  const next = vm.refreshTradeData({ freshPositions: true })
  pending[1]({ data: [] })
  await next
  pending[0]({ data: ['already-closed-position'] })
  await first
  assert.deepEqual(displayed.at(-1), [])
})

test('returning to the same account still rejects responses from its previous visit', async () => {
  const { vm, pending, displayed } = panel()
  const first = vm.refreshTradeData()
  vm.selectedCredentialId = 18
  const second = vm.refreshTradeData()
  vm.selectedCredentialId = 17
  const third = vm.refreshTradeData()
  pending[2]({ data: ['current-visit'] })
  await third
  pending[0]({ data: ['old-visit'] })
  pending[1]({ data: ['other-account'] })
  await Promise.all([first, second])
  assert.deepEqual(displayed.at(-1), ['current-visit'])
})

test('position confirmations do not repeat balance or slow history queries', async () => {
  const { vm, pending, displayed, api } = panel()
  for (const name of ['getBalance', 'getHistory', 'getPositionHistory']) {
    api[name] = () => assert.fail(`Unexpected confirmation query: ${name}`)
  }
  const done = vm.refreshTradeData({ freshPositions: true, positionsOnly: true })
  pending[0]({ data: ['confirmed'] })
  await done
  assert.deepEqual(displayed.at(-1), ['confirmed'])
})

test('final confirmation fetches a fresh balance without repeating history', async () => {
  const { vm, pending, api } = panel()
  const calls = []
  api.getBalance = async (...args) => { calls.push(args); return { data: { available: 100 } } }
  api.getHistory = () => assert.fail('Final confirmation must not reload history')
  api.getPositionHistory = () => assert.fail('Final confirmation must not reload position history')
  const done = vm.refreshTradeData({ freshPositions: true, positionsOnly: true, confirmBalance: true })
  pending[0]({ data: [] })
  await done
  assert.deepEqual(calls, [[17, 'swap', { symbol: 'BTC/USDT' }, true]])
  assert.equal(vm.balanceReady, true)
})

test('account switch hides the previous account before the scheduled refresh runs', () => {
  const names = ['accountDataCurrent', 'balance', 'positions', 'history']
  const methods = Object.fromEntries(names.map(name => {
    const line = source.split('\n').find(line => line.trimStart().startsWith(`${name}()`))
    return [name, new Function(`return ({${line.trim().replace(/,$/, '')}}).${name}`)()]
  }))
  const vm = { selectedCredentialId: 17, marketType: 'spot', normalizedSymbol: 'BTC/USDT',
    contextKey: JSON.stringify([17, 'spot', 'BTC/USDT', '', '', '']),
    quickTradeStore: { balance: { available: 100 }, positions: ['old-position'], history: ['old-order'] } }
  Object.defineProperty(vm, 'accountDataCurrent', { get: () => methods.accountDataCurrent.call(vm) })
  assert.deepEqual(methods.positions.call(vm), ['old-position'])
  vm.selectedCredentialId = 18
  assert.equal(methods.balance.call(vm), null)
  assert.deepEqual(methods.positions.call(vm), [])
  assert.deepEqual(methods.history.call(vm), [])
})
