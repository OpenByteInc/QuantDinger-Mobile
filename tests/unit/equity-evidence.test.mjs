import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import locales from '../../src/locales/equity-research.js'
import { blsRows, financialPeriodKey, financialPeriods, hiborRows, latestFinancials, pollDelay, previewTiming } from '../../src/utils/equityEvidence.mjs'

const source = readFileSync(new URL('../../src/components/EquityEvidence.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .+$/gm, '').replace('export default', 'return')
const component = equityContext => new Function('aiAnalysisApi', 'blsRows', 'hiborRows', 'pollDelay', 'previewTiming', 'financialPeriodKey', 'financialPeriods', script)({ equityContext }, blsRows, hiborRows, pollDelay, previewTiming, financialPeriodKey, financialPeriods)

test('preview lifetime follows collection time, including on market holidays', async () => {
  const now = Date.parse('2026-12-20T15:21:00+08:00')
  const record = { status: 'ready', id: 'fresh', last_session: '2026-12-18', available_at: '2026-12-20T15:19:00+08:00' }
  assert.deepEqual(previewTiming(record, now), { expiresAt: now + 480000, refreshIn: 600000 })
  assert.ok(previewTiming({ as_of: '2026-12-20T00:39:00+08:00' }, now).expiresAt < now)
  assert.equal(previewTiming({ as_of: 'invalid' }, now).expiresAt, 0)
  record.available_at = new Date(Date.now() - 120000).toISOString()
  const events = []
  const vm = { ...component(async () => ({ data: record })).methods, market: 'HKStock', symbol: '09636', generation: 1,
    $emit: (...args) => events.push(args) }
  await vm.load(1)
  vm.cancel()
  assert.deepEqual(events, [['ready', { market: vm.market, symbol: vm.symbol, id: record.id, expiresAt: Date.parse(record.available_at) + 600000 }]])
})

test('company evidence is optional and limits labels, dates, trend rows and outbound links', () => {
  const { methods, computed } = component()
  const vm = { ...methods, view: {} }
  assert.equal(computed.hiring.call(vm), null)
  assert.deepEqual(computed.companyEvents.call(vm), [])
  vm.view.hiring = {
    title: 'Tencent', source_url: 'https://careers.tencent.com/tencentcareer/api/post/Query',
    display_url: 'https://careers.tencent.com/en-us/search.html',
    count: 0, as_of: '2026-12-20T12:30:00Z', comparisons: [{ prior_as_of: '2026-12-12', change: -3 }, null]
  }
  const hiring = computed.hiring.call(vm)
  assert.equal(hiring.count, 0)
  assert.equal(hiring.href, vm.view.hiring.display_url)
  vm.view.hiring.display_url = 'https://job-boards.greenhouse.io.example.org/'
  assert.equal(computed.hiring.call(vm).href, vm.view.hiring.source_url)
  assert.equal(vm.companyLink('https://job-boards.greenhouse.io/neteasegames'), 'https://job-boards.greenhouse.io/neteasegames')
  assert.equal(hiring.comparisons.length, 1)
  assert.deepEqual(hiring.roles, [])
  vm.view.hiring.count = null
  assert.equal(computed.hiring.call(vm), null)
  for (const url of ['javascript:alert(1)', 'http://www.sec.gov/', 'https://www.sec.gov.example.org/', 'https://u@www.sec.gov/']) {
    assert.equal(vm.companyLink(url), undefined)
  }
  vm.view.supply_chain = [
    { kind: 'upstream', date: '2026-10-20', excerpt: 'Vendor terms', source_url: 'https://www.sec.gov/Archives/' },
    { kind: 'invalid', date: '2026-10-21', title: 'Do not render' }
  ]
  vm.view.capital_events = [null, { kind: 'issuance', date: '2026-12-01', title: 'Proposal', source_url: 'javascript:alert(1)' }]
  const rows = computed.companyEvents.call(vm)
  assert.deepEqual(rows.map(row => row.kind), ['issuance', 'upstream'])
  assert.equal(rows[0].href, undefined)
  assert.equal(rows[1].href, 'https://www.sec.gov/Archives/')
  assert.equal(rows[1].title, 'Vendor terms')
  for (const locale of Object.values(locales)) {
    for (const key of ['companySignals', 'upstream', 'downstream', 'industry_chain', 'executive_change', 'insider_trade', 'buyback', 'issuance', 'newsLead', 'boardPositions', 'boardAds', 'boardScope', 'roleExamples']) {
      assert.ok(locale['equityResearch.' + key], key)
    }
  }
})

test('Form 4 distinguishes an option exercise from an insider purchase in all locales', () => {
  for (const locale of Object.values(locales)) {
    const vm = { ...component().methods, $t: (key, opts) => locale[key].replace('{id}', opts?.id) }
    assert.equal(vm.filingTitle('Form 4'), vm.filingTitle('4'))
    assert.match(vm.filingTitle('4/A'), /4\/A/)
    for (const [code, key] of Object.entries({ M: 'exercise', F: 'taxOrExercise', P: 'purchase', S: 'sale', A: 'award', G: 'gift', D: 'issuerTransfer', C: 'conversion' })) {
      const line = vm.transactionLine({ code, date: '2026-12-01', shares: '239', price: '0', side: 'A' })
      assert.ok(line.includes(locale['equityResearch.' + key]))
      assert.ok(line.includes('239') && line.includes(locale['equityResearch.unitPrice'] + ' 0'))
      assert.doesNotMatch(line, /code=|side=|kind=/)
      if (code === 'M') assert.ok(!line.includes(locale['equityResearch.purchase']))
    }
  }
})

test('daily gaps show missing sessions once without counting observed bars or guessing a legacy count', () => {
  const { methods, computed } = component()
  const view = { sessions: 116, gaps: ['daily_window', 'daily', 'news'], missing_sessions: ['2026-11-02', '2026-11-13', '2026-11-17', '2026-11-23'] }
  for (const locale of Object.values(locales)) {
    const vm = { ...methods, view, $t: key => locale[key] }
    const daily = locale['equityResearch.dailyBars']
    assert.ok(daily)
    assert.deepEqual(computed.gaps.call(vm), [daily + ' (4)', locale['equityResearch.news']])
    vm.view = { gaps: ['daily'] }
    assert.deepEqual(computed.gaps.call(vm), [daily])
    vm.view = { gaps: [] }
    assert.deepEqual(computed.gaps.call(vm), [])
  }
})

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

test('daily close labels require the actual trading session even for a stale snapshot', () => {
  const { dailyClose } = component().computed
  for (const status of ['partial', 'stale']) {
    const view = { status, price: { basis: 'daily_close' } }
    assert.equal(dailyClose.call({ view }), false)
    view.last_session = '2026-12-18'
    assert.equal(dailyClose.call({ view }), true)
    delete view.price.basis
    assert.equal(dailyClose.call({ view }), false)
  }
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

test('financial periods show genuine zeroes and keep legacy annual points only for missing years', () => {
  const options = component()
  const view = {
    financial_periods: [
      { period_end: '2025-12-31', period_type: 'annual', currency: 'CNY', total_revenue: 100, net_income: -5 },
      { period_end: '2026-06-30', period_type: 'interim', currency: 'CNY', net_income: 0 },
      { period_end: '2024-12-31', period_type: 'ttm', currency: 'CNY', total_revenue: 123 },
      { period_end: '2026-06-30', period_type: 'quarterly', currency: 'USD', net_income: null },
      { period_end: '2026-06-30', period_type: 'quarterly', total_revenue: 432 }
    ],
    revenue: [{ period_end: '2024-12-31' }, { period_end: '2025-12-31' }]
  }
  const vm = { ...options.methods, view, $i18n: { locale: 'en-US' } }
  vm.periods = options.computed.periods.call(vm)
  assert.deepEqual(vm.periods, view.financial_periods.slice(0, 3))
  assert.equal(vm.financialPeriodKey(vm.periods[2].period_type), 'professional_report.metric_part.ttm')
  assert.deepEqual(options.computed.annualHistory.call(vm), [view.revenue[0]])
  assert.equal(vm.delta(0), '0')
  assert.equal(vm.delta(-5), '-5')
  assert.equal(vm.delta(0.123), '+0.12')
  assert.doesNotMatch(source, /v-html/)
  assert.match(source, /row\.transactions/)
  assert.match(source, /item\.observed_window\.volume_vs_prior_20x/)
})

test('standalone trailing figures retain period labels and defer to same-date filings', () => {
  const ttm = { period_type: 'ttm', period_end: '2026-06-30', currency: 'CNY', net_income: 88416000 }
  const annual = { ...ttm, period_type: 'annual', period_end: '2025-12-31' }
  const interim = { ...ttm, period_type: 'interim', net_income: 31940000, net_income_yoy_pct: -96.3 }
  const latest = (...financial_periods) => latestFinancials({ financial_periods })
  assert.equal(latest(), null)
  assert.equal(latest(ttm).periodKey, 'professional_report.metric_part.ttm')
  assert.equal(latest(annual, ttm).period, ttm)
  assert.equal(latest(ttm, interim).period, interim)
  assert.deepEqual(latest(ttm, interim).figures, [{ label: 'netIncome', value: 31940000, change: -96.3 }])
  assert.equal(latest(interim, ttm).periodKey, 'equityResearch.interim')
  assert.equal(latest({ ...ttm, period_type: 'quarterly' }, ttm).periodKey, 'equityResearch.quarter')
})

test('macro explanations override templates only when explicitly selected and nonempty', () => {
  const report = readFileSync(new URL('../../src/components/ProfessionalAnalysisReport.vue', import.meta.url), 'utf8')
  const method = report.slice(report.indexOf('    dimensionNarrative(item)'), report.indexOf('    cleanText(value) {'))
  const vm = {
    ...new Function('blsRows', 'hiborRows', 'return ({' + method + '})')(blsRows, hiborRows),
    cleanText: text => text.trim(), $i18n: { locale: 'en-US' },
    $t: (key, args) => args?.facts || key, narrativeSeparator: () => ' · ',
    equityEvidence: { macro_series: [{ series: 'CUUR0000SA0', period: '2025-06', value: 333 }] }
  }
  const selected = { key: 'macro', narrative: '  Rate changes  ', narrative_code: { use_report_text: true } }
  assert.equal(vm.dimensionNarrative(selected), 'Rate changes')
  assert.match(vm.dimensionNarrative({ ...selected, narrative: ' ' }), /333/)
  assert.match(vm.dimensionNarrative({ ...selected, narrative_code: { use_report_text: false } }), /333/)
})

test('monthly changes preserve their units, signs and observation periods', () => {
  const vm = { ...component().methods, $i18n: { locale: 'en-US' }, $t: key => key }
  const months = { period: '2025-02', previous_period: '2025-01', year_ago_period: '2024-02' }
  const cpi = vm.blsChanges({ ...months, series: 'CUUR0000SA0', mom_pct: 0, yoy_pct: 4.2 })
  assert.match(cpi, /2025-01\) 0%.*2024-02\) \+4.2%/)
  assert.match(vm.blsChanges({ ...months, series: 'CES0000000001', mom_change_thousands: -2 }), /-2$/)
  assert.equal(vm.blsChanges({ series: 'CUUR0000SA0', mom_pct: 5 }), '')
  const [rate] = hiborRows({ macro: { HKMA: {
    one_month_pct: 3, end_of_day: '2026-01-12', previous_end_of_day: '2026-01-09', one_month_change_bps: 0
  } } })
  assert.equal(rate.previousDate, '2026-01-09')
  assert.equal(rate.changeBps, 0)
})
