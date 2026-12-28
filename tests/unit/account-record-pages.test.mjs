import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import * as detail from '../../src/utils/accountDetail.js'
import { brokerRowCurrency } from '../../src/utils/forthright.js'

function setup(file, dependencies, fields) {
  const source = readFileSync(new URL('../../src/' + file, import.meta.url), 'utf8')
  const script = source.split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
  const scope = { computed, nextTick, ref, watch, useI18n: () => ({ t: key => key, locale: ref('en-US') }), ...dependencies }
  return new Function(...Object.keys(scope), script + '\nreturn {' + fields + '}')(...Object.values(scope))
}

test('31 positions use four pages with no repeated rows, preserving the page across refreshes', async () => {
  const rows = Array.from({ length: 31 }, (_, id) => ({ id }))
  const props = reactive({ rows, loading: false })
  const view = setup('components/AccountRecordPages.vue', { defineProps: () => props }, 'page,items,turnPage')
  const seen = []
  for (let page = 1; page <= 4; page++) {
    await view.turnPage(page)
    assert.equal(view.items.value.length, page === 4 ? 1 : 10)
    seen.push(...view.items.value.map(row => row.id))
  }
  assert.deepEqual(seen, rows.map(row => row.id))
  props.loading = true
  props.rows = []
  await nextTick()
  props.rows = rows
  props.loading = false
  await nextTick()
  assert.equal(view.page.value, 4)
  props.rows = rows.slice(0, 12)
  await nextTick()
  assert.equal(view.page.value, 2)
  assert.deepEqual(view.items.value.map(row => row.id), [10, 11])
  props.rows = []
  await nextTick()
  assert.equal(view.page.value, 1)
  assert.deepEqual(view.items.value, [])
})

const settle = () => new Promise(resolve => setImmediate(resolve))

function accountPage(brokerApi) {
  const route = reactive({ params: { id: 18 } })
  const page = setup('views/profile/CredentialDetail.vue', {
    ...detail, brokerApi, brokerRowCurrency, useRoute: () => route, useRouter: () => ({}),
    startVisiblePolling: () => () => {}, onBeforeUnmount: () => {}, notificationTime: () => null,
    credentialsApi: { list: async () => ({ data: [18, 19].map(id => ({ id, exchange_id: 'forthright' })) }) },
    isDirectOpenApiBroker: () => true, stockBroker: () => true
  }, 'activeTab,marketFilter,visibleRows,recordsFailed,loading,refresh,positionCount,recentFills,recordFields')
  return { route, ...page }
}

test('Forthright positions are available before slow fills and only the failed tab reports an error', async () => {
  let failHistory
  const broker = {
    status: async () => ({ data: { connected: true } }),
    account: async () => ({ data: {} }),
    positions: async () => ({ data: [{ symbol: 'AAPL' }] }),
    orders: async () => ({ data: [] }),
    fills: () => new Promise((resolve, reject) => { failHistory = reject })
  }
  const page = accountPage(broker)
  await settle()
  page.activeTab.value = 'positions'
  assert.equal(page.loading.value, true)
  assert.equal(page.visibleRows.value[0].symbol, 'AAPL')
  failHistory(new Error('timeout'))
  await settle()
  page.activeTab.value = 'orders'
  assert.equal(page.recordsFailed.value, false)
  page.activeTab.value = 'history'
  assert.equal(page.recordsFailed.value, true)
  assert.equal(page.recentFills.value, null)
  broker.fills = async () => ({ data: [{ id: 'execution', order_id: 'order', amount: 250, filled_qty: 5, filled_avg_price: 50, currency: 'USD' }] })
  await page.refresh()
  assert.equal(page.recordsFailed.value, false)
  const fields = Object.fromEntries(page.recordFields(page.visibleRows.value[0]).map(row => [row.key, row.value]))
  assert.equal(fields.filled, '5')
  assert.equal(fields.orderId, 'order')
  assert.equal(fields.quantity, undefined)
  broker.positions = async () => ({ data: null })
  await page.refresh(true)
  page.activeTab.value = 'positions'
  assert.equal(page.recordsFailed.value, true)
  assert.equal(page.positionCount.value, null)
  assert.equal(page.visibleRows.value.length, 0)
  broker.positions = async () => ({ data: [] })
  await page.refresh()
  assert.equal(page.recordsFailed.value, false)
  assert.equal(page.positionCount.value, 0)
})

test('an old account response cannot overwrite the new account or continue its requests', async () => {
  let release
  const calls = []
  const page = accountPage({
    status: async () => ({ data: { connected: true } }),
    account: async () => ({ data: {} }),
    positions: (_, id) => id === 18 ? new Promise(resolve => { release = resolve }) : { data: [{ symbol: 'current' }] },
    orders: async (_, id) => { calls.push(id); return { data: [] } },
    fills: async () => ({ data: [] })
  })
  await settle()
  page.route.params.id = 19
  await settle()
  release({ data: [{ symbol: 'old' }] })
  await settle()
  page.activeTab.value = 'positions'
  assert.equal(page.visibleRows.value[0].symbol, 'current')
  assert.deepEqual(calls, [19])
})
