import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { computed, ref } from 'vue'
import { rankStrategies } from '../../src/utils/strategyDisplay.js'

const source = readFileSync(new URL('../../src/views/v2/StrategyHub.vue', import.meta.url), 'utf8')
const script = source.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^import .*\r?\n/gm, '')

function home(items, getIndicators) {
  const environment = {
    computed, ref, rankStrategies, marketApi: { getIndicators },
    ASSET_TYPES: { SCRIPT_TEMPLATE: 'script_template' }, nextTick: fn => fn(),
    onMounted() {}, defineExpose() {},
    useI18n: () => ({ t: key => key, locale: ref('en-US') }),
    useRouter: () => ({})
  }
  const vm = new Function(...Object.keys(environment), `${script}\nreturn { items, preference, spotlight, pageItems, loadStrategies, selectPreference, page, pageCount, failed, requestedPage }`)(...Object.values(environment))
  vm.items.value = items
  return vm
}

test('Run discovery ranks the feature independently of the full market catalogue', () => {
  const items = [
    { id: 1, total_return: 36, max_drawdown: 12 },
    { id: 2, total_return: 18, max_drawdown: 9 },
    { id: 3, total_return: 1, max_drawdown: 2 },
    { id: 4, total_return: -3, max_drawdown: 4 },
    { id: 5, total_return: null, max_drawdown: null }
  ]
  const vm = home(items)
  for (const [preference, feature] of [['balanced', 1], ['stable', 3], ['active', 1]]) {
    vm.preference.value = preference
    assert.equal(vm.spotlight.value.id, feature)
    assert.deepEqual(vm.pageItems.value.map(item => item.id), [1, 2, 3, 4, 5])
  }
  assert.deepEqual(items.map(item => item.id), [1, 2, 3, 4, 5])
})

test('empty and single-strategy catalogues never duplicate or invent recommendations', () => {
  const vm = home([])
  assert.equal(vm.spotlight.value, null)
  assert.deepEqual(vm.pageItems.value, [])
  vm.items.value = [{ id: 1 }]
  assert.equal(vm.spotlight.value.id, 1)
  assert.deepEqual(vm.pageItems.value, [{ id: 1 }])
})

test('discovery pages through the entire catalogue without changing the featured strategy', async () => {
  const rows = Array.from({ length: 24 }, (_, index) => ({ id: index + 1 }))
  const vm = home([], async ({ page, page_size, asset_type }) => {
    assert.equal(asset_type, 'script_template')
    return { data: { items: rows.slice((page - 1) * page_size, page * page_size), total: rows.length } }
  })
  await vm.loadStrategies()
  assert.equal(vm.pageCount.value, 3)
  const seen = [...vm.pageItems.value]
  for (const page of [2, 3]) {
    await vm.loadStrategies(page)
    assert.equal(vm.spotlight.value.id, 1)
    assert.equal(vm.page.value, page)
    seen.push(...vm.pageItems.value)
  }
  assert.deepEqual(seen, rows)
  vm.selectPreference('stable')
  assert.equal(vm.page.value, 3)
  assert.equal(vm.pageItems.value.length, 4)
  await vm.loadStrategies(1)
  assert.equal(vm.pageItems.value.length, 10)
})

test('page failure preserves the current page and retries the requested one', async () => {
  let fail = true
  const vm = home([{ id: 1 }, { id: 2 }], async () => {
    if (fail) throw new Error()
    return { data: { items: [{ id: 11 }], total_pages: 2, total: 11 } }
  })
  await vm.loadStrategies(2)
  assert.equal(vm.failed.value, true)
  assert.equal(vm.page.value, 1)
  assert.equal(vm.pageItems.value[1].id, 2)
  fail = false
  await vm.loadStrategies(vm.requestedPage.value)
  assert.equal(vm.failed.value, false)
  assert.equal(vm.page.value, 2)
  assert.equal(vm.pageItems.value[0].id, 11)
})
