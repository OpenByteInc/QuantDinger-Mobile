import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { blsRows, hiborRows, pollDelay } from '../../src/utils/equityEvidence.mjs'

const source = readFileSync(new URL('../../src/components/EquityEvidence.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .+$/gm, '').replace('export default', 'return')
const component = equityContext => new Function('aiAnalysisApi', 'blsRows', 'hiborRows', 'pollDelay', script)({ equityContext }, blsRows, hiborRows, pollDelay)

test('missing data is never converted into a zero CPI or an unrelated macro series', () => {
  const rows = blsRows({ macro_series: [
    { series: 'CUUR0000SA0', period: '2025-08', value: null },
    { series: 'OTHER', period: '2025-08', value: 33 },
    { series: 'CES0000000001', period: '2025-07', value: '' },
    null
  ] })
  assert.deepEqual(rows, [])
  assert.deepEqual(hiborRows({ macro: { HKMA: { overnight_pct: null, one_month_pct: '' } } }), [])
})

test('partial evidence retries without pinning the wrong response or losing absent statement fields', async () => {
  const payloads = [{ data: { status: 'partial' } }, { data: null }, { data: { status: 'ready' } }]
  const options = component(async () => payloads.shift())
  const vm = { ...options.methods, market: 'USStock', symbol: 'BRK.B', generation: 1, $emit: () => assert.fail('unexpected pin') }
  await vm.load(1)
  assert.ok(vm.timer)
  vm.cancel()
  await vm.load(vm.generation)
  assert.equal(vm.current.status, 'unavailable')
  await vm.load(vm.generation)
  assert.equal(vm.current.status, 'unavailable')
  vm.view = { fundamental: { financial_statements: { latest_quarter: {} } } }
  assert.equal(options.computed.quarter.call(vm), null)
  vm.view.fundamental.financial_statements.latest_quarter = { currency: 'CNY', income_statement: { total_revenue: 100 } }
  assert.equal(options.computed.quarter.call(vm).currency, 'CNY')
  assert.equal(vm.localTime(null), '')
})

test('pending and stale snapshots back off and stop after ten minutes without becoming pinned', async () => {
  for (const status of ['pending', 'stale']) {
    assert.equal(pollDelay(status, 0), 3000)
    assert.equal(pollDelay(status, 119999), 6000)
    assert.equal(pollDelay(status, 120000), 15000)
    assert.equal(pollDelay(status, 599000), 1000)
    assert.equal(pollDelay(status, 600000), 0)
    const options = component(async () => ({ data: { status, id: 'old' } }))
    const vm = { ...options.methods, market: 'HKStock', symbol: '00700', generation: 1, $emit: () => assert.fail('unexpected pin') }
    await vm.load(1, Date.now() - 125000)
    assert.ok(vm.timer)
    vm.cancel()
    await vm.load(vm.generation, Date.now() - 600001)
    assert.equal(vm.timer, null)
    assert.equal(vm.current.status, status === 'pending' ? 'unavailable' : 'stale')
  }
  assert.equal(pollDelay('partial', 600000), 0)
  assert.match(source, /!evidence && view\.status !== 'pending'.+@click="refresh"/)
})

test('a delayed request cannot restore a cancelled snapshot and inactive views release pins', async () => {
  const events = []
  let resolve
  const options = component(() => new Promise(done => { resolve = done }))
  const vm = { ...options.methods, market: 'USStock', symbol: 'MSFT', generation: 1, $emit: (...args) => events.push(args) }
  const request = vm.load(1)
  vm.suspend()
  vm.symbol = 'AAPL'
  resolve({ data: { status: 'ready', id: 'wrong' } })
  await request
  assert.equal(vm.current, null)
  assert.equal(vm.timer, null)
  assert.deepEqual(events, [])
  vm.current = { status: 'ready' }
  options.deactivated.call(vm)
  vm.refresh()
  assert.equal(vm.timer, null)
  assert.deepEqual(events, [['reset']])
})

test('missing research routes hide evidence on legacy servers while other failures remain visible', async () => {
  for (const status of [404, 405, 500, 503, 'disabled']) {
    const options = component(async () => {
      if (status === 'disabled') return { data: { status } }
      throw Object.assign(new Error('request failed'), { response: { status } })
    })
    const events = []
    const vm = { ...options.methods, market: 'USStock', symbol: 'MSFT', generation: 1, timer: null, $emit: (...args) => events.push(args) }
    await vm.load(1)
    const hidden = [404, 405, 'disabled'].includes(status)
    assert.equal(vm.current.status, hidden ? 'disabled' : 'unavailable')
    assert.equal(vm.timer, null)
    assert.deepEqual(events, hidden ? [['disabled', { market: 'USStock', symbol: 'MSFT', disabled: true }]] : [])
  }
})

test('HKMA accepts as_of and Hong Kong ratios preserve signs and zeroes', () => {
  assert.equal(hiborRows({ macro: { HKMA: { as_of: '2026-11-20', overnight_pct: 0 } } })[0].period, '2026-11-20')
  assert.equal(hiborRows(null, [{ metric: 'hibor_1m', value: 2, as_of: '2025-06-30' }])[0].period, '2025-06-30')
  const { ratios } = component().computed
  const vm = { view: { market: 'HKStock', fundamental: { profit_margin: -1.2, roe: 0, roa: 3.3 } }, $t: v => v, number: v => v }
  assert.match(ratios.call(vm).join(' '), /profit_margin -1.2%.*roe 0%/)
  vm.view.market = 'USStock'
  assert.deepEqual(ratios.call(vm), [])
})
