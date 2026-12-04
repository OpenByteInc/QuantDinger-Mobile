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
