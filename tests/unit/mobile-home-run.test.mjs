import { priceMovement } from '../../src/views/asset-overview/homeSeries.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compile, computed, createSSRApp, ref, watch } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { holdingSections, markets } from '../../src/views/asset-overview/analytics.mjs'
import { marketQuotes, quoteDate } from '../../src/views/asset-overview/marketQuotes.mjs'
import { assetLabels } from '../../src/locales/asset-overview.js'

function setup (view, fields, mocks) {
  const source = readFileSync(new URL('../../src/views/' + view + '.vue', import.meta.url), 'utf8')
  const script = source.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '')
  const env = {
    computed, ref, watch,
    defineOptions () {}, defineExpose () {}, onMounted () {}, onBeforeUnmount () {},
    onActivated () {}, onDeactivated () {},
    useI18n: () => ({ t: key => key, locale: ref('en-US') }),
    useRouter: () => ({}),
    ...mocks
  }
  return new Function(...Object.keys(env), script + '\nreturn { ' + fields + ' }')(...Object.values(env))
}

function marketPulse (getOverview, cached = null) {
  return setup('v2/MarketPulse', 'loadGlobalIndices, group, groups, quotes, updated, failed, locale', {
    marketQuotes, quoteDate,
    sessionStorage: { getItem: () => JSON.stringify(cached), setItem () {} },
    globalMarketApi: { getOverview }
  })
}

test('market pulse switches between four PC categories with local prices and no extra fetch', async () => {
  const data = {
    indices: Array.from({ length: 7 }, (_, i) => ({ symbol: 'i' + i, name_cn: '指数' + i, price: 7066.17 })),
    forex: [{ symbol: 'EUR/USD', price: 1.12345, change_percent: -0.12 }],
    commodities: [{ name_en: 'Gold', price: 3520, unit: 'USD/oz' }],
    crypto: [{ symbol: 'BTC', price: 47958.25, change_24h: 0.46 }]
  }
  let calls = 0
  const vm = marketPulse(async () => { calls++; return { data } })
  await vm.loadGlobalIndices()
  assert.deepEqual(Object.keys(vm.groups), Object.keys(data))
  assert.equal(vm.group.value, 'indices')
  assert.deepEqual(vm.quotes.value.map(q => q.key), ['i0','i1','i2','i3','i4','i5'])
  assert.equal(vm.quotes.value[0].price, '7,066.17')
  vm.locale.value = 'zh-CN'
  assert.equal(vm.quotes.value[0].label, data.indices[0].name_cn)
  vm.group.value = 'forex'
  assert.equal(vm.quotes.value[0].price, '1.12345')
  assert.equal(vm.quotes.value[0].tone, 'down')
  vm.group.value = 'commodities'
  assert.equal(vm.quotes.value[0].unit, 'USD/oz')
  assert.equal(vm.quotes.value[0].price, '3,520.00')
  assert.equal(vm.quotes.value[0].change, '—')
  vm.group.value = 'crypto'
  assert.equal(vm.quotes.value[0].price, '$47,958.25')
  assert.equal(vm.quotes.value[0].change, '+0.46%')
  assert.equal(calls, 1)
})

test('market pulse drops placeholders, preserves real zero changes and labels cached quotes on outages', async () => {
  const empty = { symbol: 'A', price: null, change_percent: 0 }
  const flat = { symbol: 'B', price: 100, change_percent: 0 }
  let data = { indices: [empty, { symbol: 'C', price: 'NaN' }], timestamp: 100 }
  const vm = marketPulse(async () => ({ data }), { indices: [empty] })
  await vm.loadGlobalIndices()
  assert.equal(vm.quotes.value.length, 0)
  assert.equal(vm.failed.value, true)
  data.indices.push(flat)
  await vm.loadGlobalIndices()
  assert.equal(vm.quotes.value.length, 1)
  assert.equal(vm.quotes.value[0].change, '0.00%')
  data = { indices: [], timestamp: 200 }
  await vm.loadGlobalIndices()
  assert.equal(vm.failed.value, true)
  assert.equal(vm.updated.value.getTime(), 100000)
  assert.equal(vm.quotes.value.length, 1)
  vm.group.value = 'forex'
  assert.equal(vm.quotes.value.length, 0)
})

test('market pulse reads server seconds and cached dates', () => {
  const date = new Date(1790000000000)
  for (const timestamp of [1790000000, '1790000000', date.getTime(), date.toISOString()]) {
    assert.deepEqual(marketPulse(null, { timestamp }).updated.value, date)
  }
  assert.equal(marketPulse(null, { timestamp: 'invalid' }).updated.value, null)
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
test('delayed marketplace availability cannot move or override the selected strategy tab', async () => {
  let activate, resolveMarket
  const available = new Promise(resolve => { resolveMarket = resolve })
  const vm = setup('v2/LiveOverview', 'sections, section, selectSection', {
    useStrategyStore: () => ({ strategies: [], setStrategies () {} }),
    useNotificationStore: () => ({ setUnreadCount () {} }),
    useRoute: () => ({ query: {} }),
    useRouter: () => ({ replace () {} }),
    marketApi: { marketplaceEnabled: () => available },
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
function dashboardOptions () {
  const source = readFileSync(new URL('../../src/views/asset-overview/dashboard.js', import.meta.url), 'utf8')
  return new Function('return ' + source.split('export default ')[1]
    .replace(/components: \{[^}]+\}/, 'components: {}'))()
}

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
  assert.match(html, /Simulation/)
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
    for (const key of ['trend', 'calendar', 'scenario', 'ai', 'prevPage', 'nextPage', 'marketOverview', 'indexDay', 'fxDay', 'commoditiesDay', 'cryptoDay', 'noQuotes']) assert.ok(labels[key])
  }
})
