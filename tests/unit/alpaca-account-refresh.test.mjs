import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { progressiveRefresh } from '../../src/utils/progressiveRefresh.js'

const source = readFileSync(new URL('../../src/components/AlpacaTradePanel.vue', import.meta.url), 'utf8')
const refresh = source.slice(source.indexOf('async function refresh(){'), source.indexOf('async function submit(){'))
const polling = source.split('\n').find(line => line.startsWith('function startAccountPolling()'))

test('Alpaca action sync restarts the minute timer and rejects old snapshots', async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 20000 })
  const pending = []
  const api = Object.fromEntries(['account', 'positions', 'orders', 'fills'].map(name => [name, () => {
    if (name !== 'account') return Promise.resolve({ data: [] })
    return new Promise(resolve => pending.push(resolve))
  }]))
  const refs = Object.fromEntries(['selectedId', 'ready', 'error', 'context', 'account', 'positions', 'orders', 'openOrders', 'loading', 'busy'].map(name => [name, { value: false }]))
  refs.selectedId.value = '1'; refs.context.value = '1:AAPL'
  const document = { hidden: false }
  const panel = new Function('refs', 'alpacaApi', 'progressiveRefresh', 'document', `
    const {selectedId,ready,error,context,account,positions,orders,openOrders,loading,busy}=refs;
    const props={symbol:'AAPL'},stockFillRows=data=>data,t=key=>key;
    const positionSyncedAt={value:0};
    let sequence=0,lastContext='',active=true,timer;
    ${polling}
    ${refresh}
    return {refresh,stop(){active=false;clearInterval(timer)}};
  `)(refs, api, progressiveRefresh, document)
  const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
  t.after(() => panel.stop())
  const old = panel.refresh()
  t.mock.timers.tick(59000)
  const action = panel.refresh()
  pending[0]({ data: { equity: 999 } }); await old
  assert.equal(refs.account.value, null)
  pending[1]({ data: { equity: 100 } }); await action
  assert.equal(refs.account.value.equity, 100)
  t.mock.timers.tick(1000); await flush()
  assert.equal(pending.length, 2)
  t.mock.timers.tick(59000); await flush()
  assert.equal(pending.length, 3)
  pending[2]({ data: { equity: 101 } }); await flush()
  document.hidden = true
  t.mock.timers.tick(60000); await flush()
  assert.equal(pending.length, 3)
})
