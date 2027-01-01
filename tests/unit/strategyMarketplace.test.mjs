import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { buildCreateRouteFromMarketAsset } from '../../src/utils/marketRoutes.js'

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('recommended is the default for both assets and is sent unchanged to the backend', async () => {
  const source = read('src/views/market/index.vue')
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'result =')
  const requests = []
  const scope = { AssetLogo: {}, AppPagination: {}, indicatorPreview: {}, ASSET_TYPES: { INDICATOR: 'indicator', SCRIPT_TEMPLATE: 'script_template' },
    marketApi: { getIndicators: async params => { requests.push(params); return { data: { items: [], total: 0 } } } } }
  vm.runInNewContext(script, scope)
  const options = scope.result
  const instance = { $t: key => key }
  for (const [key, fn] of Object.entries(options.methods)) instance[key] = fn.bind(instance)
  Object.assign(instance, options.data.call(instance))
  for (const assetType of ['indicator', 'script_template']) {
    instance.assetType = assetType
    instance.isStrategyAsset = assetType === 'script_template'
    instance.sort = instance.defaultSortFor(assetType)
    await instance.loadPage()
    assert.equal(requests.at(-1).sort_by, 'recommended')
    const choices = options.computed.sortColumns.call(instance).map(item => item.value)
    assert.ok(choices.includes('recommended'))
    assert.ok(choices.includes('hot'))
    if (instance.isStrategyAsset) assert.ok(choices.includes('score'))
  }
  instance.sort = 'score'
  await instance.loadPage()
  assert.equal(requests.at(-1).sort_by, 'score')
})

test('mobile strategy market uses the same compatibility filter contract', () => {
  const source = read('src/views/market/index.vue')
  for (const parameter of ['market', 'market_type', 'binding_mode', 'strategy_type', 'direction_mode', 'leverage']) {
    assert.match(source, new RegExp(`${parameter}`))
  }
  assert.doesNotMatch(source, /key: 'timeframe'/)
  assert.match(source, /activeStrategyFilterCount/)
})

for (const assetType of ['indicator', 'script_template']) {
  test(`${assetType} pagination preserves filters, clamps boundaries, and returns the app scroller to the top`, async () => {
    const source = read('src/views/market/index.vue')
    const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'result =')
    const rows = Array.from({ length: 23 }, (_, index) => ({ id: index + 1 }))
    const requests = []
    const scrolls = []
    const scope = {
      AssetLogo: {}, AppPagination: {},
      indicatorPreview: {},
      ASSET_TYPES: { INDICATOR: 'indicator', SCRIPT_TEMPLATE: 'script_template' },
      window: { scrollTo() { assert.fail('The window is not the application scroll container') } },
      marketApi: { getIndicators: async params => {
        requests.push(params)
        return { data: { items: rows.slice((params.page - 1) * params.page_size, params.page * params.page_size), total: rows.length } }
      } }
    }
    vm.runInNewContext(script, scope)
    const options = scope.result
    const instance = {
      $t: key => key,
      $nextTick: callback => callback(),
      $el: { closest: selector => {
        assert.equal(selector, '.app-main')
        return { scrollTo: position => scrolls.push(position.top) }
      } }
    }
    for (const [key, fn] of Object.entries(options.methods)) instance[key] = fn.bind(instance)
    Object.assign(instance, options.data.call(instance), { assetType, keyword: 'trend', pricing: 'paid', sort: 'newest' })
    for (const key of ['pageCount', 'isStrategyAsset']) Object.defineProperty(instance, key, { get: () => options.computed[key].call(instance) })
    await instance.loadPage()
    assert.equal(instance.pageCount, 3)
    assert.equal(instance.items.length, 10)
    await instance.goPage(2)
    assert.equal(instance.items[0].id, 11)
    assert.equal(requests.at(-1).keyword, 'trend')
    assert.equal(requests.at(-1).pricing_type, 'paid')
    assert.equal(requests.at(-1).sort_by, 'newest')
    assert.equal(requests.at(-1).asset_type, assetType)
    await instance.goPage(99)
    assert.equal(instance.page, 3)
    assert.equal(instance.items.length, 3)
    assert.equal(instance.items[0].id, 21)
    await instance.goPage(4)
    assert.equal(requests.length, 3)
    await instance.goPage(0)
    assert.equal(instance.page, 1)
    assert.equal(instance.items[0].id, 1)
    assert.deepEqual(scrolls, [0, 0, 0])
    await instance.goPage(2)
    await instance.reload()
    assert.equal(instance.page, 1)
    assert.equal(requests.at(-1).page, 1)
  })
}

test('mobile strategy marketplace exposes execution and confirmation cadence', () => {
  const list = read('src/views/market/index.vue')
  const detail = read('src/views/market/Detail.vue')
  for (const field of ['execution_mode', 'execution_frequency', 'confirmation_frequencies']) {
    assert.match(list + detail, new RegExp(field))
  }
  assert.match(list + detail, /marketplace_contract/)
  assert.doesNotMatch(detail, /source_controlled/)
  assert.match(detail, /hasStrategyContractMetadata/)
})

function marketDetail (indicator, marketApi = {}) {
  const detail = read('src/views/market/Detail.vue')
  const methods = detail.slice(detail.indexOf('    goCreateStrategy()'), detail.indexOf('    goIndicatorChart()'))
  const routes = []
  const ctx = {
    indicator, indicatorId: 5, bindingMode: indicator.binding_mode,
    strategyRoute: buildCreateRouteFromMarketAsset(indicator),
    $router: { push: route => routes.push(route) }, $t: key => key, routes
  }
  return Object.assign(ctx, vm.runInNewContext('({' + methods + '})', {
    marketApi, buildCreateRouteFromMarketAsset, showToast () {}
  }))
}

test('purchased originals go straight to configuration regardless of binding mode or visibility', () => {
  const detail = read('src/views/market/Detail.vue')
  const create = read('src/views/trading/CreateStrategy.vue')
  assert.doesNotMatch(detail + create, /requires_backtest|requiresBacktest|adaptation_backtest_required/)
  assert.match(detail, /@click="goCreateStrategy"/)
  assert.match(detail, /bindingMode === 'parameterized' && strategyRoute"[\s\S]*?@click="openAdaptation"/)
  for (const binding_mode of ['parameterized', 'fixed', 'portfolio', 'universe']) {
    const indicator = { asset_type: 'script_template', name: 'Original', binding_mode, source_script_source_id: 9 }
    const page = marketDetail({ ...indicator, script_source_id: 31, is_encrypted: true })
    page.goCreateStrategy()
    assert.deepEqual(page.routes, [{ path: '/trading/create', query: { source_id: 31, name: 'Original' } }])
    assert.equal(page.showAdaptation, undefined)
    assert.deepEqual(buildCreateRouteFromMarketAsset({ indicator, purchased_script_source_id: 31 }), page.routes[0])
    assert.equal(buildCreateRouteFromMarketAsset(indicator), null)
    assert.equal(buildCreateRouteFromMarketAsset({ indicator, script_source_id: 31, local_copy_missing: true }), null)
  }
  assert.equal(buildCreateRouteFromMarketAsset({ asset_type: 'indicator', script_source_id: 7 }), null)
})

test('only explicit compatible instrument changes create a separate deployable copy', async () => {
  let compatible = false
  const copies = []
  const page = marketDetail({ asset_type: 'script_template', script_source_id: 31, name: 'Original', binding_mode: 'parameterized' }, {
    checkStrategyCompatibility: async () => ({ data: { compatible } }),
    adaptStrategy: async (id, args) => {
      copies.push([id, args.target_instrument])
      return { data: { script_source_id: 57, target_instrument: 'USStock:MSFT' } }
    }
  })
  page.openAdaptation()
  page.adaptationTarget = 'HKStock:00700.HK'
  await page.checkCompatibility()
  await page.createAdaptedCopy()
  assert.deepEqual(copies, [])
  assert.deepEqual(page.routes, [])
  compatible = true
  page.adaptationTarget = 'USStock:MSFT'
  await page.checkCompatibility()
  await page.createAdaptedCopy()
  assert.deepEqual(copies, [[5, 'USStock:MSFT']])
  assert.deepEqual(page.routes, [{ path: '/trading/create', query: { source_id: 57, name: 'Original · USStock:MSFT' } }])
  page.goCreateStrategy()
  assert.equal(page.routes[1].query.source_id, 31)
})
