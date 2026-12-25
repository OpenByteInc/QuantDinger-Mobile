import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const source = await readFile(new URL('../../src/views/trading/StrategyDetail.vue', import.meta.url), 'utf8')
const methods = source.slice(source.indexOf('    async loadPerformance('), source.indexOf('    async loadOwnership('))
const loaders = new Function('strategyApi', 'return ({' + methods + '})')

function page() {
  const api = {
    getDetail: async () => ({ data: { id: 1, execution_mode: 'signal' } }),
    getPositions: async () => ({ data: [] }),
    getTradeLedger: async () => ({ data: {} }),
    getLogs: async () => ({ data: [] }),
    getAiDecisions: async () => ({ data: [] })
  }
  const state = {
    ...loaders(api), strategyId: 1, performance: {}, filteredLogs: [], pageSize: 10,
    logPage: 1, tradePage: 1, managedPositions: rows => rows, followStopRelease() {}, scheduleRuntimeCheck() {}
  }
  return { api, state }
}

test('one performance request supplies both the chart and metrics even for empty or zero equity', async () => {
  const { api, state } = page()
  let calls = 0
  let fallbacks = 0
  api.getEquityCurve = async () => { fallbacks++; return { data: [] } }
  for (const points of [[], [{ time: 101, equity: 0 }]]) {
    api.getPerformance = async () => { calls++; return { data: { latest_equity: 0, equity_curve: points } } }
    await state.load()
    assert.equal(state.detailFailed, false)
    assert.equal(state.performance.equity_curve, points)
  }
  assert.equal(calls, 2)
  assert.equal(fallbacks, 0)
})

test('older responses fall back once and a failed refresh preserves only the same execution mode', async () => {
  const { api, state } = page()
  const points = [{ time: 101, equity: 500 }]
  let fallbacks = 0
  api.getPerformance = async () => ({ data: { latest_equity: 500 } })
  api.getEquityCurve = async () => { fallbacks++; return { data: points } }
  await state.load()
  assert.equal(state.performance.equity_curve, points)
  api.getPerformance = async () => { throw new Error('offline') }
  await state.load()
  assert.equal(state.detailFailed, true)
  assert.equal(state.performance.equity_curve, points)
  assert.equal(fallbacks, 1)
  api.getDetail = async () => ({ data: { id: 1, execution_mode: 'live' } })
  await state.load()
  assert.deepEqual(state.performance, {})
})
