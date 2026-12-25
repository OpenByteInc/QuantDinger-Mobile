import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const source = await readFile(new URL('../../src/views/trading/StrategyDetail.vue', import.meta.url), 'utf8')
const method = source.slice(source.indexOf('    async loadOwnership('), source.indexOf('    canPollGridOrders('))
const buildLoader = new Function('strategyApi', 'showToast', `return ({${method}}).loadOwnership`)

function setup(fetch) {
  const notifications = []
  const state = {
    strategyId: 1,
    ownershipLoading: false,
    ownershipFailed: false,
    ownership: { items: [{ symbol: 'CPRT', account_qty: 52 }], status: 'ok' },
    $t: key => key
  }
  return { state, notifications, load: buildLoader({ getPositionOwnership: fetch }, value => notifications.push(value)).bind(state) }
}

test('failed snapshot discards stale rows; retry can recover a valid empty account', async () => {
  let fail = true
  const { state, notifications, load } = setup(async () => {
    if (fail) throw new Error('snapshot_unavailable')
    return { data: { items: [], status: 'ok' } }
  })
  await load(false)
  assert.equal(state.ownershipFailed, true)
  assert.equal(state.ownership.status, 'unavailable')
  assert.deepEqual(state.ownership.items, [])
  assert.equal(state.ownershipLoading, false)
  assert.equal(notifications.length, 0)
  fail = false
  await load()
  assert.equal(state.ownershipFailed, false)
  assert.equal(state.ownership.status, 'ok')
})

test('missing or malformed snapshot is not presented as an empty account', async () => {
  for (const response of [{}, { data: null }, { data: {} }, { data: { items: {} } }]) {
    const { state, notifications, load } = setup(async () => response)
    await load()
    assert.equal(state.ownershipFailed, true)
    assert.equal(notifications.length, 1)
  }
})

test('repeated refresh cannot overwrite an in-flight snapshot', async () => {
  let resolve
  let requests = 0
  const { state, load } = setup(() => { requests++; return new Promise(done => { resolve = done }) })
  const first = load()
  await load()
  assert.equal(requests, 1)
  assert.equal(state.ownershipLoading, true)
  resolve({ data: { items: [{ symbol: 'CPRT', account_qty: 50 }], status: 'ok' } })
  await first
  assert.equal(state.ownership.items[0].account_qty, 50)
  assert.equal(state.ownershipLoading, false)
})

const repairMethods = source.slice(source.indexOf('    managedPositions('), source.indexOf('    finite(value)'))
const buildRepair = new Function('strategyApi', 'showToast', `return ({${repairMethods}})`)

test('ignore only confirmed live spot dust and keep fractional shares, contracts and virtual positions', () => {
  const state = { ...buildRepair(), isLiveStrategy: true }
  const rows = [
    { market_type: 'spot', position_state: 'exit_residual', size: 0.00037 },
    { market_type: 'spot', position_state: 'open', size: 0.00037 },
    { market_type: 'USStock', size: 0.01 }, { market_type: 'HKStock', size: 1 },
    { market_type: 'swap', size: 0.00037 }
  ]
  assert.deepEqual(state.managedPositions(rows), rows.slice(1))
  state.isLiveStrategy = false
  assert.deepEqual(state.managedPositions(rows), rows)
})

test('one click fixes an external exit, refreshes and ignores double taps', async () => {
  const calls = []
  const notifications = []
  const api = { async repairPositionOwnership(payload) { calls.push(payload); return { data: { status: 'reconciled' } } } }
  const state = {
    ...buildRepair(api, message => notifications.push(message)), componentActive: true,
    strategyId: 7, isLiveStrategy: true, showOwnershipRepair: true, $t: key => key,
    load: async () => notifications.push('refresh')
  }
  const row = { symbol: 'PYTH/USDT', side: 'long', strategy_qty: 69.56037, reconcile_strategy_id: 7 }
  const repair = () => state.repairOwnership(row, 'reconcile_external_close')
  state.isRunning = true
  await repair()
  assert.equal(calls.length, 0)
  state.isRunning = false
  await Promise.all([repair(), repair()])
  assert.deepEqual(calls, [{ id: 7, symbol: row.symbol, side: 'long', action: 'reconcile_external_close' }])
  assert.equal(state.showOwnershipRepair, false)
  assert.deepEqual(notifications, [{ message: 'trading.position_fix_fixed', type: 'success' }, 'refresh'])
})
