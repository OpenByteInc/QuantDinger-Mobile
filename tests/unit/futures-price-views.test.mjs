import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import { formatFuturesPrice, futuresPriceDecimals } from '../../src/utils/futuresPricePrecision.js'
import { messageAiUsage } from '../../src/utils/aiUsageDisplay.js'
import { buildHistoryResultPayload } from '../../src/utils/aiAnalysisHistory.js'
import { formatReportPrice, reportActionVisibility, reportCurrentPrice, reportProseAttrs } from '../../src/utils/professionalReport.js'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
function options(path) {
  const script = read(path).match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace(/^import\s+[\s\S]*?\s+from\s+['"][^'"]+['"]\s*$/gm, '')
    .replace(/^import\s+['"][^'"]+['"]\s*$/gm, '')
    .replace('export default', 'component =')
  const scope = { WorkspaceHeader: {}, ReportSummary: {}, ReportPublication: {}, ReportCloseChart: {}, ReportResearchView: {}, EquityEvidence: {}, formatFuturesPrice, messageAiUsage, SymbolPicker: {}, QuantCat: {}, ResearchChart: {}, AiModelPicker: {}, AiUsageReceipt: {}, ResearchDocuments: {}, ResearchTaskCard: {} }
  Object.assign(scope, { ReportText: {}, buildHistoryResultPayload, formatReportPrice, reportActionVisibility, reportCurrentPrice, reportProseAttrs })
  runInNewContext(script, scope)
  return scope.component
}

const instruments = [
  ['6AZ26', 0.66549999, '0.66550'],
  ['6JZ26', 0.0066555, '0.0066555'],
  ['6EZ26', 1.05355, '1.05355'],
  ['MESZ26', 7314, '7,314.00']
]

test('AI quote header, report price and history use the contract identity', () => {
  const hub = options('src/views/ai-hub/index.vue').methods
  const report = options('src/components/ProfessionalAnalysisReport.vue').methods
  const history = options('src/views/ai-analysis/History.vue').methods
  for (const [symbol, price, expected] of instruments) {
    const view = { context: { market: 'Futures', symbol }, instrument: { market: 'Futures', symbol }, $i18n: { locale: 'en-US' } }
    assert.equal(hub.formatMarketPrice.call(view, price), expected)
    assert.equal(report.formatPrice.call(view, price), expected)
    assert.equal(history.formatNumber.call(view, price, 'Futures', symbol), expected)
  }
  assert.match(read('src/views/ai-analysis/History.vue'), /formatNumber\(item.price, item.market, item.symbol\)/)
  const view = { instrument: { market: 'Futures', canonical_symbol: '6JZ26' }, $i18n: { locale: 'de-DE' } }
  assert.equal(report.formatPrice.call(view, 0.0066555), '0,0066555')
})

test('report cards and close charts remove float tails without losing small prices', () => {
  const hub = options('src/views/ai-hub/index.vue').methods
  const report = options('src/components/ProfessionalAnalysisReport.vue').methods
  for (const [market, price, expected] of [
    ['HKStock', Math.fround(25.36), '25.36'], ['HKStock', Math.fround(0.805), '0.805'],
    ['USStock', Math.fround(219.24), '219.24'], ['USStock', 0.1234, '0.1234'],
    ['Crypto', 0.00001234, '0.00001234'], ['Crypto', 1.234e-8, '0.00000001234'],
    ['HKStock', null, '--'], ['HKStock', 0, '0.00']
  ]) {
    const view = { context: { market }, instrument: { market }, $i18n: { locale: 'zh-CN' } }
    assert.equal(hub.formatMarketPrice.call(view, price), expected)
    assert.equal(report.formatPrice.call(view, price), expected)
  }
  assert.match(read('src/components/ProfessionalAnalysisReport.vue'), /<ReportCloseChart [^>]*:format="formatPrice"/)
})

test('history displays the saved report currency and percentage without inventing missing prices', () => {
  const history = options('src/views/ai-analysis/History.vue')
  const sample = {
    schema_version: 'professional_report_v1', instrument: { quote_currency: 'HKD' },
    decision_profile: { decision: 'BUY', confidence: 1 },
    language: 'ar-SA', research_note: { headline: '09636.HK — نظرة عامة', standfirst: 'For review.' },
    methodology: { action_supplied: true, action_confidence_supplied: true },
    evidence_snapshot: { observations: [{ metric: 'quote.price', value: 24.7 }] }
  }
  const rows = [
    { full_result: JSON.stringify({ report: sample }), decision: 'HOLD', confidence: 0.7, price: 12 },
    { full_result: { professional_report: { ...sample, methodology: {}, evidence_snapshot: {} } }, price: '0.00', confidence: 0.5 },
    { full_result: { schema_version: '1.0', instrument: {}, decision_profile: { decision: 'HOLD' } }, confidence: 0.5, price: 7 },
    { full_result: 'malformed' }
  ]
  const [saved, sparse, legacy, unknown] = history.computed.list.call({ ...history.methods, aiStore: { history: rows } })
  assert.equal(saved.currency, 'HKD')
  assert.equal(saved.summary, sample.research_note.headline)
  assert.equal(saved.prose.dir, 'rtl')
  assert.equal(history.methods.getMarketName.call({ $t: key => key.split('.').pop() }, 'CNStock'), 'market_chinastock')
  assert.equal(saved.price, 24.7)
  assert.equal(saved.decision, 'BUY')
  assert.equal(saved.displayConfidence, 1)
  assert.equal(sparse.visibility.action, false)
  assert.equal(sparse.displayConfidence, null)
  assert.equal(sparse.price, null)
  assert.equal(legacy.displayConfidence, 50)
  assert.equal(legacy.price, 7)
  assert.equal(unknown.currentReport, false)
  assert.equal(rows[0].price, 12)
})

test('the full report does not repeat a first paragraph selected as the fallback lead', () => {
  const summary = options('src/components/ProfessionalAnalysisReport.vue').computed.summary
  const vm = { note: { sections: [{ paragraphs: ['Body.'] }] }, report: { executive_summary: 'Body.' }, cleanText: text => text }
  assert.equal(summary.call(vm), '')
  vm.note.standfirst = 'A distinct lead.'
  assert.equal(summary.call(vm), 'A distinct lead.')
})

test('watchlist and chart header retain futures precision and legacy fallbacks', () => {
  const watchlist = read('src/views/asset-overview/AssetWatchlist.vue')
  const code = watchlist.match(/function formatPrice\(value, market, symbol\) \{[\s\S]*?\n\}/)[0]
  const scope = { formatFuturesPrice, locale: { value: 'en-US' } }
  runInNewContext(`${code}\nformatter = formatPrice`, scope)
  assert.match(watchlist, /formatPrice\(item.price, item.market, item.symbol\)/)
  const chart = read('src/views/indicator/Chart.vue')
  const priceFunction = chart.match(/^const price=(value=>\{[\s\S]*?\n\})/m)[1]
  const chartData = { value: null }
  for (const [symbol, price, expected] of instruments) {
    assert.equal(scope.formatter(price, 'Futures', symbol), expected)
    const chartScope = { ...scope, form: { market: 'Futures', symbol }, chartData }
    runInNewContext(`formatter = ${priceFunction}`, chartScope)
    assert.equal(chartScope.formatter(price), expected)
    assert.equal(chartScope.formatter(null), '—')
  }
  assert.equal(scope.formatter(0.123456, 'Crypto', 'BTC/USDT'), '0.123456')
  assert.equal(scope.formatter(65.75, 'HKStock', '03690'), '65.75')
  assert.equal(scope.formatter(null, 'Futures', '6AZ26'), '—')
  assert.equal(scope.formatter(0.12345678, 'Futures', 'UNKNOWNZ26'), '0.123457')
  chartData.value = { chart_stream: true, pricePrecision: 4 }
  const broker = { ...scope, chartData, form: { market: 'USStock', symbol: 'SPCX' } }
  runInNewContext(`formatter = ${priceFunction}`, broker)
  assert.equal(broker.formatter(149.855), '149.8550')
  chartData.value.pricePrecision = 2
  assert.equal(broker.formatter(149.855), (149.855).toFixed(2))
})

test('chart axes reset contract precision on symbol changes and account quotes carry symbol', () => {
  const chart = read('src/components/MarketChart.vue')
  assert.match(read('src/views/indicator/Chart.vue'), /:market="form.market" :symbol="form.symbol"/)
  assert.match(chart, /setPriceVolumePrecision\(props.data\?\.pricePrecision\?\?futuresPriceDecimals\(props.market,props.symbol\)\?\?2,chart.getPriceVolumePrecision\(\).volume\)/)
  assert.match(chart, /watch\(\(\)=>\[props.data,props.market,props.symbol,props.main,props.lower\],render/)
  assert.match(read('src/views/profile/CredentialDetail.vue'), /accountPrice\(value,locale.value,row.market,row.symbol\)/)
})

test('the chart render resets price precision while preserving volume precision', () => {
  const code = read('src/components/MarketChart.vue').match(/function render\(\)\{[\s\S]*?\n\}/)[0]
  let precision = { price: 2, volume: 4 }
  const scope = {
    futuresPriceDecimals,
    props: { market: 'Futures', symbol: '6JZ26', data: null },
    chart: {
      getPriceVolumePrecision: () => precision,
      setPriceVolumePrecision: (price, volume) => { precision = { price, volume } },
      removeIndicator() {},
      applyNewData() {}
    },
    toCandles: () => [], buildPriceChartData: () => [], captureChartViewport: () => null,
    renderVersion: 0, customPanes: [], overlays: []
  }
  runInNewContext(`${code}\nrender()`, scope)
  assert.deepEqual(precision, { price: 7, volume: 4 })
  for (const [market, symbol, expected] of [
    ['Futures', '6AZ26', 5], ['Futures', 'MNQZ26', 2],
    ['Futures', 'UNKNOWNZ26', 2], ['USStock', 'MSFT', 2], ['Crypto', 'BTC/USDT', 2]
  ]) {
    Object.assign(scope.props, { market, symbol })
    runInNewContext('render()', scope)
    assert.deepEqual(precision, { price: expected, volume: 4 })
  }
})
