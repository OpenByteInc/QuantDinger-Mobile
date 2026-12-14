import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { strategyStopPending } from '../../src/utils/strategyCommandPolling.js'

const source = await readFile(new URL('../../src/views/trading/StrategyDetail.vue', import.meta.url), 'utf8')

test('pending stops only lock the affected strategy until its command and lease finish', () => {
  const check = new Function('strategyStopPending', source.split('    isStopping() {')[1].split('\n    },')[0])
  const state = { strategyId: 7, strategy: { status: 'running' }, stopCommandTrackers: new Set(['70:12']) }
  assert.equal(check.call(state, strategyStopPending), false)
  state.stopCommandTrackers.add('7:34')
  assert.equal(check.call(state, strategyStopPending), true)
  state.stopCommandTrackers.clear()
  state.strategy.runtime_health = { stop_pending: true }
  assert.equal(check.call(state, strategyStopPending), true)
  state.strategy.runtime_health = { runtime_lease_active: true }
  assert.equal(check.call(state, strategyStopPending), false)
  state.strategy.status = 'stopped'
  assert.equal(check.call(state, strategyStopPending), true)
  state.strategy.runtime_health = {}
  assert.equal(check.call(state, strategyStopPending), false)
})

test('strategy trades and logs paginate independently', () => {
  assert.match(source, /v-for="\(item, index\) in pagedTrades"/)
  assert.match(source, /v-model="tradePage"/)
  assert.match(source, /v-for="\(item, index\) in pagedLogs"/)
  assert.match(source, /v-model="logPage"/)
  assert.match(source, /pageSize: 10/)
})

test('log filters reset pagination and retain more than the former hundred rows', () => {
  assert.match(source, /logFilter\(\) \{ this\.logPage = 1 \}/)
  assert.match(source, /strategyApi\.getLogs\(this\.strategyId, 1000\)/)
})
