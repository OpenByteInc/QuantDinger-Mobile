import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { computed, ref } from 'vue'
import { rankStrategies } from '../../src/utils/strategyDisplay.js'

const source = readFileSync(new URL('../../src/views/v2/StrategyHub.vue', import.meta.url), 'utf8')
const script = source.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^import .*\r?\n/gm, '')

function home(items) {
  const environment = {
    computed, ref, rankStrategies,
    defineOptions() {}, onActivated() {}, onDeactivated() {}, onBeforeUnmount() {}, watch() {},
    useI18n: () => ({ t: key => key, locale: ref('en-US') }),
    useRouter: () => ({})
  }
  const vm = new Function(...Object.keys(environment), `${script}\nreturn { items, preference, spotlight, topStrategies }`)(...Object.values(environment))
  vm.items.value = items
  return vm
}

test('homepage shows the ranked feature once and uses the next strategies for discovery', () => {
  const items = [
    { id: 1, total_return: 36, max_drawdown: 12 },
    { id: 2, total_return: 18, max_drawdown: 9 },
    { id: 3, total_return: 1, max_drawdown: 2 },
    { id: 4, total_return: -3, max_drawdown: 4 },
    { id: 5, total_return: null, max_drawdown: null }
  ]
  const vm = home(items)
  for (const [preference, feature, others] of [
    ['balanced', 1, [2, 3, 4]],
    ['stable', 3, [4, 2, 1]],
    ['active', 1, [2, 3, 4]]
  ]) {
    vm.preference.value = preference
    assert.equal(vm.spotlight.value.id, feature)
    assert.deepEqual(vm.topStrategies.value.map(item => item.id), others)
    assert.ok(!vm.topStrategies.value.some(item => item.id === feature))
  }
  assert.deepEqual(items.map(item => item.id), [1, 2, 3, 4, 5])
})

test('empty and single-strategy catalogues never duplicate or invent recommendations', () => {
  const vm = home([])
  assert.equal(vm.spotlight.value, null)
  assert.deepEqual(vm.topStrategies.value, [])
  vm.items.value = [{ id: 1 }]
  assert.equal(vm.spotlight.value.id, 1)
  assert.deepEqual(vm.topStrategies.value, [])
})
