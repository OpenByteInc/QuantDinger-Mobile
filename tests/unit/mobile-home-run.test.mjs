import { priceMovement } from '../../src/views/asset-overview/homeSeries.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compile, computed, createSSRApp, nextTick, reactive, ref, watch } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { homePortfolioGroups } from '../../src/utils/homePortfolio.js'
import { holdingSections, markets } from '../../src/views/asset-overview/analytics.mjs'
import { assetLabels } from '../../src/locales/asset-overview.js'

function setup (view, fields, mocks) {
  const source = readFileSync(new URL('../../src/views/' + view + '.vue', import.meta.url), 'utf8')
  const script = source.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '')
  const env = {
    computed, ref, watch, isPaperRun: () => false,
    defineOptions () {}, defineExpose () {}, onMounted () {}, onBeforeUnmount () {},
    onActivated () {}, onDeactivated () {},
    useI18n: () => ({ t: key => key, locale: ref('en-US') }),
    useRouter: () => ({}),
    ...mocks
  }
  return new Function(...Object.keys(env), script + '\nreturn { ' + fields + ' }')(...Object.values(env))
}

test('home refresh works without global markets and still updates the watchlist and account snapshot', async () => {
  const { refreshHome } = dashboardOptions().methods
  const calls = []
  const vm = { $refs: {}, run: async op => { calls.push(op); return 'done' } }
  assert.equal(await refreshHome.call(vm), 'done')
  vm.state = {}
  vm.$refs.watchlist = { refresh: () => calls.push('watchlist') }
  assert.equal(await refreshHome.call(vm), 'done')
  assert.deepEqual(calls, [undefined, 'watchlist', 'refresh'])
})

test('watchlist heading counts all matches across pages and updates with the search', async () => {
  const vm = setup('asset-overview/AssetWatchlist', 'watchlist, matches, keyword, watchlistRows, watchlistPage, t', {})
  const source = readFileSync(new URL('../../src/views/asset-overview/AssetWatchlist.vue', import.meta.url), 'utf8')
  const render = compile(source.match(/<div class="watchlist-labels"[\s\S]*?<\/div>/)[0])
  const header = () => renderToString(createSSRApp({ render, setup: () => vm }))
  vm.watchlist.value = Array.from({ length: 23 }, (_, i) => ({ symbol: 'S' + i }))
  assert.equal(vm.watchlistRows.value.length, 20)
  assert.match(await header(), /\(23\)/)
  vm.watchlistPage.value = 2
  vm.keyword.value = 's21'
  await Promise.resolve()
  assert.match(await header(), /\(1\)/)
  assert.equal(vm.watchlistRows.value[0].symbol, 'S21')
  vm.keyword.value = ''
  assert.match(await header(), /\(23\)/)
})

test('leaving watchlist cancels streaming and prevents late responses from reopening it', async () => {
  let stop, finish, starts = 0, stops = 0
  const list = { data: Array.from({ length: 21 }, (_, i) => ({ symbol: 'S' + i })) }
  const api = { getList: async () => list }
  const vm = setup('asset-overview/AssetWatchlist', 'loadWatchlist, watchlistRows, watchlistPage, watchlistFailed', {
    watchlistApi: api,
    onBeforeUnmount: fn => { stop = fn },
    startWatchlistQuoteStream: () => { starts++; return () => { stops++ } }
  })
  await vm.loadWatchlist()
  assert.equal(vm.watchlistRows.value.length, 20)
  vm.watchlistPage.value = 2
  assert.equal(vm.watchlistRows.value[0].symbol, 'S20')
  api.getList = async () => { throw new Error('offline') }
  await vm.loadWatchlist()
  assert.equal(vm.watchlistFailed.value, true)
  assert.equal(stops, 1)
  api.getList = () => new Promise(resolve => { finish = resolve })
  const request = vm.loadWatchlist()
  stop()
  finish(list)
  await request
  assert.equal(starts, 1)
})

test('strategy list keeps distinguishing suffixes, symbols, and outstanding orders when compact', async () => {
  const rows = [
    { id: 1, name: 'QA-20261214-1400-CTA-NoOrders', symbol: 'BTC/USDT' },
    { id: 2, name: 'QA-20261214-1400-CTA-Virtual', symbol: 'ETH/USDT', market: 'crypto', runtime_health: { pending_orders: 2 } }
  ]
  const vm = setup('v2/LiveOverview', 'section, statusFilter, filteredStrategies, keyword, strategyNameParts, strategyAsset, pendingCount, filtersOpen, searchInput, focusSearch, amountsHidden, money, pnlClass', {
    nextTick,
    useStrategyStore: () => ({ strategies: rows }),
    useNotificationStore: () => ({}),
    useRoute: () => ({ query: { section: 'mine' } })
  })
  vm.section.value = 'mine'
  vm.statusFilter.value = 'all'
  for (const row of rows) {
    assert.equal(vm.strategyNameParts(row).join(''), row.name)
    assert.equal(vm.strategyAsset(row).market, 'Crypto')
  }
  assert.equal(vm.strategyNameParts(rows[0]).at(-1), 'NoOrders')
  assert.deepEqual(vm.strategyNameParts({ name: 'Simple' }), ['Simple'])
  assert.equal(vm.strategyAsset({ symbol: 'BTC', market: 'USStock' }).market, 'USStock')
  let focused = false
  vm.searchInput.value = { focus: () => { focused = vm.filtersOpen.value } }
  await vm.focusSearch()
  assert.equal(focused, true)
  vm.keyword.value = 'virtual'
  assert.deepEqual(vm.filteredStrategies.value.map(item => item.id), [2])
  assert.equal(vm.pendingCount(vm.filteredStrategies.value[0]), 2)
  assert.equal(vm.money(null), '—')
  vm.amountsHidden.value = true
  assert.equal(vm.money(-10), '••••')
  assert.equal(vm.pnlClass(-10), '')
})

test('run defaults to active strategies, separates attention, and resets filters for history', async () => {
  const rows = [
    { id: 1, execution_mode: 'live', status: 'stopped', error_message: 'offline' },
    { id: 2, execution_mode: 'signal', status: 'running' },
    { id: 3, execution_mode: 'signal', status: 'stopped' }
  ]
  let target
  const vm = setup('v2/LiveOverview', 'section, selectSection, filteredStrategies, statusFilter, executionMode, keyword, modeFilters, todayPnl', {
    useStrategyStore: () => ({ strategies: rows, setStrategies () {} }),
    useNotificationStore: () => ({ setUnreadCount () {} }),
    useRoute: () => ({ query: {} }),
    useRouter: () => ({ replace: route => { target = route } }),
    strategyApi: { getList: async () => ({ data: rows }), getUnreadNotificationCount: async () => ({ data: 0 }) }
  })
  const ids = () => vm.filteredStrategies.value.map(item => item.id)
  assert.equal(vm.todayPnl({ today_pnl: null, performance: { today_pnl: 350 } }), null)
  assert.equal(vm.todayPnl({ today_pnl: 0, performance: { today_pnl: 350 } }), 0)
  assert.equal(vm.todayPnl({ performance: { today_pnl: -20 } }), -20)
  assert.equal(vm.section.value, 'runs')
  assert.equal(vm.modeFilters.value[0].count, 2)
  assert.deepEqual(ids(), [2])
  vm.statusFilter.value = 'attention'
  assert.deepEqual(ids(), [1])
  vm.executionMode.value = 'live'
  vm.keyword.value = 'no match'
  vm.selectSection('mine')
  assert.equal(target.query.section, 'mine')
  assert.equal(ids().length, 3)
  assert.equal(vm.modeFilters.value[0].count, 3)
  vm.statusFilter.value = 'stopped'
  assert.deepEqual(ids(), [1, 3])
  vm.selectSection('discover')
  assert.equal(target.query.section, 'discover')
  vm.selectSection('runs')
  assert.deepEqual(ids(), [2])
})

test('the live summary excludes broker simulations without dropping list rows or counting unverified accounts', async () => {
  const client = readFileSync(new URL('../../src/components/run-tools/client.js', import.meta.url), 'utf8')
  const { isPaperRun, paperAccounts } = new Function('http', client.replace(/^import .*$/gm, '').replaceAll('export ', '') +
    '\nreturn { isPaperRun, paperAccounts }')(async () => { throw new Error('offline') })
  const rows = [1, 2].map(id => ({ id, status: 'running', market: 'USStock', execution_mode: 'live',
    exchange_config: { exchange_id: 'alpaca', credential_id: id }, total_pnl: id === 1 ? 1400 : 30 }))
  const vm = setup('v2/LiveOverview', 'paperAccountIds, summaryStrategies, filteredStrategies, executionModeLabel, executionMode, modeFilters, failed, degraded, checkingAccounts', {
    useStrategyStore: () => ({ strategies: rows }), useNotificationStore: () => ({}), useRoute: () => ({ query: {} }), isPaperRun
  })
  assert.equal(vm.summaryStrategies.value.length, 0)
  assert.equal(vm.checkingAccounts.value, true)
  assert.equal(vm.degraded.value, false)
  vm.paperAccountIds.value = await paperAccounts()
  assert.equal(vm.degraded.value, true)
  assert.equal(vm.executionModeLabel(rows[0]), '—')
  assert.equal(vm.summaryStrategies.value.length, 0)
  vm.paperAccountIds.value = ['alpaca:1']
  assert.equal(vm.executionModeLabel(rows[0]), 'runTools.paper')
  assert.equal(vm.filteredStrategies.value.length, 2)
  assert.deepEqual(vm.modeFilters.value.map(mode => mode.count), [2, 1, 1, 0])
  vm.executionMode.value = 'paper'
  assert.deepEqual(vm.filteredStrategies.value.map(item => item.id), [1])
  vm.executionMode.value = 'live'
  assert.deepEqual(vm.filteredStrategies.value.map(item => item.id), [2])
  assert.equal(homePortfolioGroups(vm.summaryStrategies.value)[0].pnl, 30)
  vm.failed.value = true
  assert.equal(vm.summaryStrategies.value.length, 0)
})

test('running strategies keep desktop API order through heartbeat and alert changes', () => {
  const store = reactive({ strategies: [31, 23, 12].map(id => ({
    id, status: 'running', runtime_health: { last_heartbeat_at: 100 - id, needs_attention: id === 23 }
  })) })
  const vm = setup('v2/LiveOverview', 'filteredStrategies, statusFilter', {
    useStrategyStore: () => store,
    useNotificationStore: () => ({}),
    useRoute: () => ({ query: {} })
  })
  const ids = () => vm.filteredStrategies.value.map(item => item.id)
  assert.deepEqual(ids(), [31, 23, 12])
  store.strategies = store.strategies.map(row => ({
    ...row, runtime_health: { last_heartbeat_at: row.id, needs_attention: row.id !== 31 }
  }))
  assert.deepEqual(ids(), [31, 23, 12])
  vm.statusFilter.value = 'attention'
  assert.deepEqual(ids(), [23, 12])
})

test('run summary displays one currency, preserves selection on refresh and falls back when a group disappears', async () => {
  const rows = ['HKD', 'USD', 'USDT'].map((currency, id) => ({
    currency, id, execution_mode: 'live', status: 'running', initial_capital: 1000, total_pnl: [-12, 50, 200][id]
  }))
  const props = reactive({ strategies: rows })
  const vm = setup('v2/RunSummary',
    't, portfolioGroups, group, selectedKey, hidden, formatPortfolioValue, formatPortfolioPercent, valueTone',
    { defineProps: () => props, homePortfolioGroups, localStorage: { getItem: () => null } })
  const source = readFileSync(new URL('../../src/views/v2/RunSummary.vue', import.meta.url), 'utf8')
  const render = compile(source.split('<template>')[1].split('\n</template>')[0])
  const html = () => renderToString(createSSRApp({ setup: () => vm, render }))
  const first = await html()
  assert.equal((first.match(/class="portfolio-group"/g) || []).length, 1)
  assert.equal((first.match(/aria-pressed=/g) || []).length, 3)
  assert.match(first, /-12\.00/)
  assert.doesNotMatch(first, /<details|1,050\.00|1,200\.00/)
  vm.selectedKey.value = 'USD'
  props.strategies = [rows[2], rows[0], { ...rows[1], total_pnl: 75 }]
  await nextTick()
  assert.equal(vm.group.value.currency, 'USD')
  const second = await html()
  assert.doesNotMatch(second, /ValueTrend|value-trend|run-period|<svg|<canvas/)
  assert.match(second, /\+75\.00/)
  assert.match(second, /1,075\.00/)
  assert.match(second, /\+7\.5%/)
  vm.hidden.value = true
  assert.doesNotMatch(await html(), /1,075\.00|7\.5%|75\.00/)
  props.strategies = [rows[2]]
  await nextTick()
  assert.equal(vm.group.value.currency, 'USDT')
  assert.doesNotMatch(await html(), /currency-tabs/)
  props.strategies = []
  await nextTick()
  assert.doesNotMatch(await html(), /portfolio-section/)
})

test('delayed marketplace availability cannot move or override the selected strategy tab', async () => {
  let activate, resolveMarket
  const available = new Promise(resolve => { resolveMarket = resolve })
  const vm = setup('v2/LiveOverview', 'sections, section, selectSection', {
    useStrategyStore: () => ({ strategies: [], setStrategies () {} }),
    useNotificationStore: () => ({ setUnreadCount () {} }),
    useRoute: () => ({ query: {} }),
    useRouter: () => ({ replace () {} }),
    marketApi: { marketplaceEnabled: () => available },
    paperAccounts: async () => [],
    strategyApi: { getList: async () => ({ data: [] }), getUnreadNotificationCount: async () => ({ data: 0 }) },
    localStorage: { getItem: () => null },
    window: { setInterval: () => 1 },
    onActivated: fn => { activate = fn }
  })
  const pending = activate()
  assert.equal(vm.sections.value[1].key, 'mine')
  vm.selectSection('mine')
  resolveMarket(true)
  await pending
  assert.equal(vm.section.value, 'mine')
  assert.deepEqual(vm.sections.value.map(tab => tab.key), ['runs', 'mine', 'discover'])
})

test('home includes the catalog alongside existing actions only when the marketplace is enabled', async () => {
  const source = readFileSync(new URL('../../src/views/asset-overview/index.vue', import.meta.url), 'utf8')
  const render = compile(source.match(/<div class="asset-actions">[\s\S]*?<\/div>/)[0])
  for (const welcome of [true, false]) {
    for (const marketplaceEnabled of [true, false]) {
      const app = createSSRApp({
        render,
        setup: () => ({ welcome, marketplaceEnabled, emptyScope: false, loading: false,
          analysisAccounts: [], state: {}, tr: key => assetLabels('en-US')[key], reviewPortfolio () {} })
      })
      const icons = readFileSync(new URL('../../src/views/asset-overview/AssetActionIcon.vue', import.meta.url), 'utf8')
      app.component('AssetActionIcon', { props: ['name'], render: compile(icons.match(/<template>([\s\S]*?)<\/template>/)[1]) })
      const html = await renderToString(app)
      assert.equal(html.match(/<svg/g).length, marketplaceEnabled ? 5 : 4)
      assert.equal(html.includes('quick-catalog'), marketplaceEnabled)
      assert.equal(html.match(/<button/g).length, marketplaceEnabled ? 5 : 4)
    }
  }
})

test('new accounts can open the watchlist without a funded portfolio', () => {
  const vm = dashboardOptions()
  assert.deepEqual(vm.computed.tabs.call({ state: {}, accounts: [] }), ['holdings', 'watchlist'])
  assert.deepEqual(vm.computed.tabs.call({ state: {}, accounts: [{ paper: true }] }),
    ['holdings', 'watchlist', 'performance', 'journal'])
})

test('watchlist return takes priority over an earlier strategy holding shortcut', () => {
  const dashboard = dashboardOptions()
  let destination
  const route = { path: '/market', query: { account: 'api-2', symbol: 'BTC/USDT' } }
  const vm = {
    $route: route, state: {}, accounts: [{ id: 'api-2', paper: true }], tab: 'holdings',
    $router: { replace: value => { destination = value.query } },
    jump: target => { destination = target },
    showAccount: (id, symbol) => { destination = [id, symbol] }
  }
  dashboard.methods.restoreHomeTab.call(vm)
  assert.deepEqual(destination, ['api-2', 'BTC/USDT'])
  assert.equal(vm.paper, true)
  vm.tab = 'watchlist'
  dashboard.watch.tab.call(vm, vm.tab)
  assert.deepEqual(destination, { tab: 'watchlist' })
  dashboard.methods.restoreHomeTab.call(vm)
  assert.equal(destination, 'watchlist')
})
function dashboardOptions (query) {
  const source = readFileSync(new URL('../../src/views/asset-overview/dashboard.js', import.meta.url), 'utf8')
  return new Function('query', 'return ' + source.split('export default ')[1]
    .replace(/components: \{[^}]+\}/, 'components: {}'))(query)
}

test('invalid portfolio responses keep the last rendered snapshot and allow retry', async () => {
  const valid = { config: { accounts: [], positions: [] }, snapshot: { accounts: [] }, credentials: [] }
  let data = valid
  const { methods } = dashboardOptions(async () => ({ code: 1, data }))
  const view = { ...methods, state: await methods.request() }
  for (const invalid of [null, [], {}, { ...valid, credentials: null }, { ...valid, snapshot: { accounts: [{}] } }]) {
    data = invalid
    await view.run()
    assert.equal(view.state, valid)
    assert.equal(view.issueKey, 'unavailable')
    assert.equal(view.loading, false)
  }
  data = { accounts: [{}] }
  await assert.rejects(view.request({ op: 'marks' }), /unavailable/)
  data = { accounts: [{ rows: [] }] }
  assert.equal(await view.request({ op: 'marks' }), data)
  data = { rows: [] }
  assert.equal(await view.request({ op: 'extract' }), data)
  data = valid
  assert.equal(await view.request({ op: 'refresh' }), valid)
})

const row = {
  id: 1, account: 'a', owner: 'Broker A', market: 'USStock', currency: 'USD',
  symbol: 'CPRT', quantity: 4, cost: 20, mark: 25, value: 100, pnl: 20, editable: true
}

function renderHoldings (rows, aggregate = false, hidden = false) {
  const methods = dashboardOptions().methods
  const vm = { hidden, ccy: 'USD', locale: 'en-US' }
  const labels = assetLabels(vm.locale)
  vm.fmt = methods.fmt.bind(vm)
  vm.tr = key => labels[key]
  vm.time = methods.time.bind(vm)
  const props = {
    quoteInfo: methods.quoteInfo.bind(vm),
    quotePrice: methods.quotePrice.bind(vm), pct: methods.pct.bind(vm), recent: [],
    ...vm, aggregate, sections: holdingSections(rows, aggregate),
    tr: key => labels[key], typeLabel: key => labels[key], typeColor: () => '', label: key => labels[key],
    money: methods.money.bind(vm), tint: methods.tint.bind(vm)
  }
  const template = readFileSync(new URL('../../src/views/asset-overview/HoldingList.vue', import.meta.url), 'utf8')
    .match(/<template>([\s\S]*?)<\/template>\s*<script/)[1]
  const app = createSSRApp({
    render: compile(template),
    setup () {
      const helpers = setup('asset-overview/HoldingList', 'rowKey, owner, ownerParts, signed, reveal, movements', {
        priceMovement, computed: fn => fn(),
        defineProps: () => props, defineEmits () {}, markets
      })
      return { ...props, ...helpers, markets }
    }
  })
  app.component('AssetLogo', { render: () => null })
  app.component('van-icon', { render: () => null })
  return renderToString(app)
}

test('holding summaries show value, source and signed P&L, with actions in the disclosure', async () => {
  const html = await renderHoldings([row])
  const summary = html.match(/<summary[\s\S]*?<\/summary>/)[0]
  assert.match(summary, /CPRT[\s\S]+Live[\s\S]+Broker A[\s\S]+100.00[\s\S]+\+20.00/)
  assert.doesNotMatch(summary, /<button|Quantity|Unit cost/)
  assert.match(summary, /row-price[\s\S]+25\.00/)
  assert.match(html, /Quantity[\s\S]+20 USD[\s\S]+25 USD[\s\S]+<button/)
  const privateHtml = await renderHoldings([row], false, true)
  assert.doesNotMatch(privateHtml, /100\.00|20\.00|25 USD|>Edit<|>Remove</)
  assert.match(privateHtml, /••••/)
})

test('price and percentage share the quote direction independently of the holding P&L', async () => {
  for (const [change, tone] of [[2, 'plus'], [-2, 'minus'], [0, '']]) {
    const priced = { ...row, marketQuote: { price: 24, change }, pnl: -change }
    const html = await renderHoldings([priced])
    const price = html.match(/class="row-price">([\s\S]*?)<\/span>/)[1]
    assert.ok(price.includes('<b class="' + tone + '">24.00</b>'))
    assert.ok(price.includes('<small class="' + tone + '">'))
    const masked = await renderHoldings([priced], false, true)
    assert.doesNotMatch(masked, /class="(plus|minus)"|24\.00/)
  }
})

test('home chart caption describes only displayed snapshots and their paper account scope', () => {
  const { computed, methods } = dashboardOptions()
  const start = new Date(2026, 11, 17, 10, 30).getTime() / 1000
  const end = start + 7200
  const vm = {
    locale: 'en-US', paper: true, homeCurve: [[start, 900], [end, 910]],
    analysisHistory: [{ at: end, scope: ['ok', 'also-ok'], count: 3 }, { at: end + 600, scope: [], count: 4 }],
    fmt: methods.fmt, tr: (key, args) => assetLabels('en-US')[key].replace('{n}', args?.n)
  }
  assert.deepEqual(computed.curveCaption.call(vm), {
    start: '10:30', end: '12:30', change: 10, label: '2 snapshots · USD · Accounts 2/3'
  })
  assert.equal(computed.curveCaption.call({ ...vm, homeCurve: [[start, 120.12], [end, 110.02]] }).change, -10.1)
  assert.equal(computed.curveCaption.call({ ...vm, paper: false }).label, '2 snapshots · USD')
  assert.equal(computed.curveCaption.call({ ...vm, homeCurve: [[start, 900]] }), null)
})

test('quote provenance is visible only in unmasked holding details', async () => {
  const priced = { ...row, markAt: 1766000000, markSource: 'example-feed', cached: true }
  const html = await renderHoldings([priced])
  assert.ok(html.includes(assetLabels('en-US').cached))
  assert.match(html, /example-feed · [^<]+/)
  assert.doesNotMatch(await renderHoldings([priced], false, true), /example-feed/)
})

test('a long holding source keeps its account suffix separate in the summary', async () => {
  const owner = 'Broker · Long portfolio name · A123456'
  const html = await renderHoldings([{ ...row, owner }])
  assert.ok(html.includes('title="' + owner + '"'))
  assert.ok(html.includes('<span>Broker · Long portfolio name</span><span> · A123456</span>'))
  assert.ok(html.includes(' · ' + owner))
})

test('cash has no price or P&L, and unpriced contracts keep their warning', async () => {
  const labels = assetLabels('en-US')
  const cash = await renderHoldings([{ ...row, market: 'Cash', symbol: 'USD', editable: false }])
  assert.doesNotMatch(cash, /P&amp;L|Unit cost|Latest price|<button/)
  const contract = await renderHoldings([{ ...row, contract: true, market: 'Crypto', value: null, notional: null, mark: null, pnl: null }])
  assert.ok(contract.includes(labels.notional) && contract.includes(labels.noMark))
  assert.doesNotMatch(contract, /\+0.00/)
})

test('combined holdings keep simulations separate and do not expose single-lot actions', async () => {
  const html = await renderHoldings([row, { ...row, id: 2, account: 'b' }, { ...row, id: 3, paper: true }], true)
  assert.equal(html.match(/<summary/g).length, 2)
  assert.match(html, /Accounts × 2[\s\S]+200.00[\s\S]+\+40.00/)
  assert.match(html, /class="badge paper"[^>]*>Paper<\/span>/)
  assert.doesNotMatch(html, /<button/)
})

test('tiny changes remain distinct from zero while masking and missing data are preserved', () => {
  const { fmt, pct } = dashboardOptions().methods
  const vm = { fmt, locale: 'en-US' }
  assert.equal(pct.call(vm, -0.000008), '-0.0008%')
  assert.equal(pct.call(vm, 0.0123), '1.23%')
  assert.equal(pct.call(vm, null), '—')
  assert.equal(pct.call({ ...vm, hidden: true }, 0.12), '••••')
})

test('collapsed balances count each affected account once, including partial and stale data', () => {
  const { methods, computed } = dashboardOptions()
  const accounts = [{ observed: 100 }, { stale: true, reason: 'syncFailed' }, { partial: true }, { marginMissing: true }]
  const affected = analysisAccounts => computed.accountsWithIssues.call({ analysisAccounts, hasBalanceIssue: methods.hasBalanceIssue })
  assert.deepEqual(affected(accounts), accounts.slice(1))
  assert.deepEqual(affected([{ observed: 100, total: 0 }]), [])
})

test('balance warnings name one affected account, summarize several and respect masking', () => {
  const { computed } = dashboardOptions()
  const account = { name: 'Exchange', reason: 'syncFailed' }
  const warning = (accountsWithIssues, hidden = false) => computed.balanceWarning.call({
    accountsWithIssues, hidden, accountLabel: a => a.name, accountStatus: a => a.reason,
    tr: (key, params) => params ? key + ' ' + params.count : key
  })
  assert.equal(warning([]), 'partialValue')
  assert.equal(warning([account]), 'partialValue · Exchange · syncFailed')
  assert.equal(warning([account, { partial: true }]), 'partialValue · balanceIssues 2')
  assert.equal(warning([account], true), 'partialValue')
})

test('asset tab clicks switch in place while account shortcuts still scroll to the workspace', () => {
  const source = readFileSync(new URL('../../src/views/asset-overview/index.vue', import.meta.url), 'utf8')
  const nav = source.match(/<nav class="asset-tabs"[\s\S]*?<\/nav>/)[0]
  assert.doesNotMatch(nav, /jump\(|scrollIntoView/)
  assert.match(nav, /@click="tab\s*=\s*k"/)
  const { methods } = dashboardOptions()
  const scrolls = []
  const vm = {
    tab: 'journal', jump: methods.jump, $nextTick: fn => fn(),
    $refs: { workspace: { scrollIntoView: options => scrolls.push(options) } }
  }
  methods.showAccount.call(vm, 'broker')
  assert.equal(vm.tab, 'holdings')
  assert.equal(vm.filter, 'broker')
  assert.deepEqual(scrolls, [{ block: 'start' }])
})

test('mobile portfolio keeps returns and moves diagnosis above the four tabs', () => {
  const { computed } = dashboardOptions()
  const tabs = computed.tabs.call({ state: {}, accounts: [{ paper: false }, { paper: true }] })
  assert.equal(tabs.length, 4)
  const view = readFileSync(new URL('../../src/views/asset-overview/index.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(view, /analysisViews|analysisChoices|tab==='settings'|form.start/)
  assert.match(view, /open\('scope'\)/)
  assert.doesNotMatch(view, /tab==='risk'|risk-grid|<risk-scenario/)
  assert.match(view, /open\('settings'\)[^>]*>.*dailyEntry/)
  assert.match(view, /form.paperNotifications/)
  assert.match(view, /manageAccount\(a\)/)
  const calendar = readFileSync(new URL('../../src/views/asset-overview/ReturnCalendar.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(view + calendar, /sampleAccounts/)
  assert.match(view, /performance-tabs[\s\S]*@click="performanceView=view"/)
  assert.match(view, /v-if="performanceView==='trend'"[\s\S]*<PortfolioChart[\s\S]*<ReturnCalendar\s+v-show="performanceView==='calendar'"/)
  assert.equal((view.match(/@click="reviewPortfolio"/g) || []).length, 1)
  assert.match(view, /@click="reviewPortfolio"[\s\S]*dailyEntry/)
  for (const lang of ['en-US', 'zh-CN', 'zh-TW', 'ja-JP', 'ko-KR']) {
    const labels = assetLabels(lang)
    assert.deepEqual(Object.keys(labels.shortTabs), tabs)
    for (const key of ['trend', 'calendar', 'scenario', 'ai', 'prevPage', 'nextPage', 'positionCount', 'profit', 'cash', 'exposure', 'byAccount', 'balanceIssues', 'manageAccounts']) assert.ok(labels[key])
    assert.equal(labels.allocation, undefined)
    assert.equal(labels.marketOverview, undefined)
  }
})
