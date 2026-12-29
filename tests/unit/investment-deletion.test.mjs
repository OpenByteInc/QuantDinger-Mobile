import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { waitForStrategyCommand } from '../../src/utils/strategyCommandPolling.js'
import { messages } from '../../src/locales/messages.js'

const vue = readFileSync(new URL('../../src/components/run-tools/StrategyDeleteSheet.vue', import.meta.url), 'utf8')
const script = vue.split('<script>')[1].split('</script>')[0].replace(/^import .*$/gm, '').replace('export default', 'return')
const preview = (size = '100.0000', snapshot = 'original') => ({
  code: 1, data: { id: 42, snapshot, can_keep: true, positions: size ? [{ symbol: '02313.HK', side: 'long', size }] : [] }
})
function setup(api = {}, mode = 'live') {
  const calls = []
  const events = []
  let time = 0
  const mock = {
    deletePreview: async () => preview(),
    stop: async (...args) => { calls.push(['stop', ...args]); return { code: 1, data: { command_id: 90 } } },
    delete: async (...args) => { calls.push(['delete', ...args]); return { code: 1 } },
    getCommandStatus: async () => ({ code: 1, data: { status: 'stopped', success: true } }),
    ...api
  }
  const poll = (fetchStatus, opts) => waitForStrategyCommand(fetchStatus, {
    ...opts, now: () => time, sleep: async delta => { time += delta }
  })
  const component = new Function('strategyApi', 'waitForStrategyCommand', script)(mock, poll)
  const state = {
    strategy: { id: 42, status: 'stopped', execution_mode: mode },
    $emit: (...args) => events.push(args), $te: key => key === 'strategyV2.stopBeforeDelete'
  }
  Object.assign(state, component.data.call(state), component.methods)
  for (const [key, get] of Object.entries(component.computed)) Object.defineProperty(state, key, { get })
  return { state, calls, events }
}

test('a stale mode cannot turn virtual settlement into a live close', async () => {
  const data = preview()
  data.data.execution_mode = 'live'
  const { state, calls } = setup({ deletePreview: async () => data }, 'signal')
  await state.refresh()
  assert.equal(state.error, 'live_detail.deleteStateChanged')
  await state.confirm()
  assert.deepEqual(calls, [])
})

test('holding shares requires an explicit choice and retaining never requests a stop', async () => {
  const { state, calls, events } = setup()
  await state.refresh()
  await state.confirm()
  assert.deepEqual(calls, [])
  assert.equal(state.quantity(state.positions[0].size), '100')
  state.action = 'keep'
  await Promise.all([state.confirm(), state.confirm()])
  assert.deepEqual(calls, [['delete', 42, { keep_positions: true, delete_snapshot: 'original' }]])
  assert.deepEqual(events, [['deleted', 42]])
})

test('close waits for command and broker settlement, then needs a new deletion confirmation', async () => {
  let reads = 0
  let checks = 0
  const { state, calls, events } = setup({
    getCommandStatus: async () => ({ code: 1, data: { success: true, status: ++checks === 1 ? 'stopping' : 'stopped' } }),
    deletePreview: async () => {
      if (++reads === 1) return preview()
      if (reads === 2) throw { response: { data: { msg: 'strategyV2.deletePendingOrders' } } }
      return preview(null, 'flat')
    }
  })
  await state.refresh()
  state.action = 'close'
  await Promise.all([state.confirm(), state.confirm()])
  assert.equal(checks, 2)
  assert.equal(reads, 3)
  assert.deepEqual(calls, [['stop', 42, true, 'original']])
  assert.ok(events.every(([event]) => event === 'refresh'))
  assert.equal(state.action, '')
  assert.equal(state.ready, true)
  await state.confirm()
  assert.deepEqual(calls[1], ['delete', 42, { keep_positions: false, delete_snapshot: 'flat' }])
})

test('partial settlement requires another choice and a new snapshot', async () => {
  let reads = 0
  const { state, calls } = setup({ deletePreview: async () => ++reads === 1 ? preview() : preview('50', 'partial') })
  await state.refresh()
  state.action = 'close'
  await state.confirm()
  assert.equal(state.ready, false)
  assert.equal(state.positions[0].size, '50')
  assert.equal(state.preview.snapshot, 'partial')
  assert.equal(calls.length, 1)
})

test('cancel during command polling never deletes or polls another strategy', async () => {
  let finish
  const { state, calls, events } = setup({ getCommandStatus: () => new Promise(resolve => { finish = resolve }) })
  await state.refresh()
  state.action = 'close'
  const request = state.confirm()
  await new Promise(resolve => setImmediate(resolve))
  state.cancel()
  state.strategy.id = 43
  finish({ code: 1, data: { success: true, status: 'stopped' } })
  await request
  assert.equal(state.ready, false)
  assert.equal(events.at(-1)[0], 'cancel')
  assert.deepEqual(calls, [['stop', 42, true, 'original']])
})

test('unknown, blocked and stale previews cannot be confirmed', async () => {
  for (const response of [{ code: 0, msg: 'strategyV2.deletePendingOrders' }, { code: 1, data: {} }, { code: 1, data: { ...preview().data, id: 43 } }]) {
    const { state, calls } = setup({ deletePreview: async () => response })
    await state.refresh()
    state.action = 'keep'
    await state.confirm()
    assert.ok(state.error)
    assert.deepEqual(calls, [])
  }
  const { state } = setup({ delete: async () => { throw { backendMessage: 'strategyV2.deleteStateChanged' } } })
  await state.refresh()
  state.action = 'keep'
  await state.confirm()
  assert.equal(state.error, 'live_detail.deleteStateChanged')
  assert.equal(state.preview, null)
})

test('signal mode, pending controls and wrong strategy cannot release positions', async () => {
  for (const mode of ['signal', 'live']) {
    const { state, calls } = setup({}, mode)
    await state.refresh()
    state.action = 'keep'
    state.disabled = mode === 'live'
    await state.confirm()
    state.disabled = false
    state.strategy.id = 43
    await state.confirm()
    assert.deepEqual(calls, [])
  }
})

test('a command timeout is not a fill and cannot delete the strategy', async () => {
  const { state, calls } = setup({ getCommandStatus: async () => ({ code: 1, data: { success: true, status: 'stopping' } }) })
  await state.refresh()
  state.action = 'close'
  await state.confirm()
  assert.equal(state.error, 'live_detail.deletePendingOrders')
  assert.equal(state.ready, false)
  assert.equal(calls.length, 1)
})

test('every deletion prompt has a translation in each mobile locale', () => {
  const keys = [...vue.matchAll(/'(live_detail|trading|common)\.(\w+)'/g)]
  for (const locale of Object.values(messages)) {
    for (const [, section, key] of keys) assert.ok(locale[section][key]?.trim(), section + '.' + key)
  }
})
