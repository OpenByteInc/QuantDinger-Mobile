import assert from 'node:assert/strict'
import test from 'node:test'
import { reportActionVisibility, reportHasTradingLevels, reportPriceSeries, reportProseAttrs, reportProseParts, reportResearchNote, reportSummarySegments, reportResearchView } from '../../src/utils/professionalReport.js'

const report = risk_plan => ({ schema_version: 'professional_report_v1', risk_plan })

test('research text keeps its own language and reading direction across UI locales', () => {
  for (const lang of ['ar-SA', 'ar', 'zh-CN', 'zh-TW', 'en-US', 'de-DE', 'fr-FR', 'ko-KR', 'ja-JP', 'th-TH', 'ru-RU', 'vi-VN']) {
    assert.deepEqual(reportProseAttrs(lang), { lang, dir: lang.startsWith('ar') ? 'rtl' : 'ltr' })
  }
  assert.deepEqual(reportProseAttrs('ar_SA'), { lang: 'ar-SA', dir: 'rtl' })
  assert.deepEqual(reportProseAttrs(null), { dir: 'auto' })
})

test('Arabic title and body keep intact financial tokens and can be copied verbatim', () => {
  const text = '09636.HK: صعود السعر عند 25.6–25.8 HKD؛ -1.5%، +2.6%.'
  const parts = reportProseParts(text)
  assert.equal(parts.join(''), text)
  assert.deepEqual(parts.filter((_, i) => i % 2), ['09636.HK', '25.6–25.8 HKD', '-1.5%', '+2.6%'])
  assert.deepEqual(reportProseParts('09636.HK: HKD 24.70'), ['09636.HK: HKD 24.70'])
})

test('research notes distinguish authored decisions and strengths from schema defaults', () => {
  const legacy = { ...report(), decision_profile: { decision: 'HOLD', confidence: 50 } }
  assert.deepEqual(reportActionVisibility(legacy), { action: true, confidence: true })
  const note = { ...legacy, research_note: { standfirst: 'Few observations' } }
  const visibility = methodology => reportActionVisibility({ report: { ...note, methodology } })
  assert.deepEqual(visibility(undefined), { action: false, confidence: false })
  assert.deepEqual(visibility({ action_supplied: false, action_confidence_supplied: true }), { action: false, confidence: false })
  assert.deepEqual(visibility({ action_supplied: true }), { action: true, confidence: false })
  assert.deepEqual(visibility({ action_supplied: true, action_confidence_supplied: 'false' }), { action: true, confidence: false })
  assert.deepEqual(visibility({ action_supplied: true, action_confidence_supplied: true }), { action: true, confidence: true })
})

test('partial reports retain a complete lead even when no full section was returned', () => {
  const value = { ...report(), methodology: { note_incomplete: true }, research_note: { standfirst: 'A complete opening.' } }
  const note = reportResearchNote(value)
  assert.equal(note.standfirst, 'A complete opening.')
  assert.deepEqual(note.sections, [])
  assert.deepEqual(reportActionVisibility(value), { action: false, confidence: false })
})

test('research notes preserve authored text and number matching sources in publication order', () => {
  const note = {
    headline: ' Growth and pricing ', standfirst: 'A measured change.',
    sections: [null, { title: 'Demand', paragraphs: [null, {}, 'Volume fell.', ' ', 'Mix improved.'], evidence_refs: ['b', 'a', 'b', 'unmatched'] }],
    sources: [
      { id: 'a', title: 'Filing', url: 'https://example.org/filing', source: 'SEC', date: '2026-09-30' },
      { id: 'b', title: 'Coverage', url: 'javascript:alert(1)' },
      { id: 'a', title: 'Duplicate', url: 'https://other.example.org' },
      { id: 'c', title: 'Unverified', url: 'https://user:pwd@example.org' }
    ]
  }
  const value = { ...report(), research_note: note }
  const parsed = reportResearchNote({ report: value })
  assert.equal(parsed.headline, 'Growth and pricing')
  assert.equal(parsed.standfirst, note.standfirst)
  assert.equal(parsed.sections.length, 1)
  assert.deepEqual(parsed.sections[0].paragraphs, ['Volume fell.', 'Mix improved.'])
  assert.deepEqual(parsed.sections[0].citations.map(item => item.number), [2, 1])
  assert.deepEqual(parsed.sources.map(item => item.url), ['https://example.org/filing', '', ''])
  assert.equal(parsed.sources[0].credit, 'SEC · 2026-09-30')
  assert.equal(note.sections[1].paragraphs.length, 5)
})

test('legacy and incomplete reports still use the original presentation without invented prose', () => {
  assert.equal(reportResearchNote(report()), null)
  assert.equal(reportResearchNote({ ...report(), research_note: { headline: {}, sections: [{ paragraphs: [' '] }] } }), null)
  const sparse = reportResearchNote({ professional_report: { ...report(), research_note: { standfirst: 'New listing' } } })
  assert.deepEqual(sparse.sections, [])
  assert.deepEqual(sparse.sources, [])
  assert.equal(reportPriceSeries(report()).length, 0)
})

test('the close chart only uses time-ordered actual observations without filling gaps or missing prices', () => {
  const bars = [
    { timestamp: '2026-11-25T13:00:00Z', close: 33.25 },
    { timestamp: '2026-11-26T13:00:00Z', close: null },
    { timestamp: '2026-11-27T13:00:00Z', close: ' ' },
    { timestamp: '2026-11-28T13:00:00Z', close: false },
    { timestamp: '2026-11-29T13:00:00Z', close: 0 },
    { timestamp: '2026-11-25T13:00:00Z', close: '33.50' },
    { timestamp: 'invalid', close: '22' },
    { timestamp: '2026-11-20', close: -1.42 }
  ]
  const points = reportPriceSeries({ ...report(), price_chart: { bars } })
  assert.deepEqual(points.map(point => point.close), [-1.42, 33.5, 0])
  assert.equal(points[0].timestamp, Date.parse('2026-11-20'))
  assert.equal(bars[0].close, 33.25)
})

test('research preserves opposite horizons and both conditions without changing execution', () => {
  const value = {
    ...report({}), evidence_snapshot: { timeframe: '4H' },
    decision_profile: { market_bias: 'BEARISH', decision: 'HOLD', confidence: 17 },
    research_view: {
      short_term: { direction: 'bullish', rationale: 'Momentum' },
      long_term: { direction: 'bearish', valuation: 'overvalued', rationale: 'Earnings' },
      opportunity: { status: 'wait_rebound', rationale: 'Below resistance' },
      bull_case: { trigger: 'Above resistance', invalidation: 'Breakout fails' },
      bear_case: { trigger: 'Below support', invalidation: 'Support reclaimed' }
    }
  }
  const view = reportResearchView({ report: value })
  assert.equal(view.timeframe, '4H')
  assert.deepEqual(view.rows.map(row => row.direction || row.status), ['bullish', 'bearish', 'wait_rebound'])
  assert.equal(view.rows[1].valuation, 'overvalued')
  assert.deepEqual(view.cases.map(row => row.invalidation), ['Breakout fails', 'Support reclaimed'])
  assert.equal(reportHasTradingLevels(value), false)
  assert.deepEqual(value.decision_profile, { market_bias: 'BEARISH', decision: 'HOLD', confidence: 17 })
})

test('legacy and sparse reports never infer a research outlook from trade actions or scores', () => {
  const value = { ...report(), decision_profile: { decision: 'BUY', market_bias: 'BULLISH' }, dimensions: [{ key: 'technical', score: 95 }] }
  assert.equal(reportResearchView(value), null)
  assert.equal(reportResearchView({ ...value, research_view: { short_term: { direction: 'other', rationale: {} }, bear_case: {} } }), null)
  const view = reportResearchView({ professional_report: { ...value, research_view: {
    long_term: { valuation: 'not_applicable' }, bear_case: { trigger: 'Only a bear case' }
  } } })
  assert.deepEqual(view.rows.map(row => [row.key, row.direction, row.valuation]), [['long_term', '', 'not_applicable']])
  assert.deepEqual(view.cases, [{ key: 'bear_case', trigger: 'Only a bear case', invalidation: '' }])
})

test('generated horizon summaries preserve each time horizon and its complete wording', () => {
  assert.deepEqual(reportSummarySegments('~24h: neutral / range (neutral) | ~3d: bullish; confirmation required | ~1w: wait | ~1m: neutral'), [
    { label: '~24h', text: 'neutral / range (neutral)' },
    { label: '~3d', text: 'bullish; confirmation required' },
    { label: '~1w', text: 'wait' },
    { label: '~1m', text: 'neutral' }
  ])
  assert.deepEqual(reportSummarySegments('约24小时:震荡/中性(强度 neutral);约3天:观察；约1周：震荡'), [
    { label: '约24小时', text: '震荡/中性(强度 neutral)' },
    { label: '约3天', text: '观察' },
    { label: '约1周', text: '震荡' }
  ])
})

test('authored prose and unrecognized summaries remain intact rather than being partially parsed', () => {
  for (const text of ['', null, '24h: watch', 'Wait for confirmation; support holds | momentum weakens', '~24h: neutral | Unknown period: bullish', 'Summary: ~24h: neutral | ~3d: bearish']) {
    assert.deepEqual(reportSummarySegments(text), [])
  }
})

test('empty plans omit empty price cells, while partial, zero-valued and candidate plans stay visible', () => {
  assert.equal(reportHasTradingLevels(null), false)
  assert.equal(reportHasTradingLevels(report({})), false)
  assert.equal(reportHasTradingLevels(report({ entry_price: null, stop_loss: '', take_profit: undefined, net_risk_reward: 'N/A', recommended_position_pct: 0 })), false)
  assert.equal(reportHasTradingLevels(report({ entry_price: 47126.7 })), true)
  assert.equal(reportHasTradingLevels(report({ net_risk_reward: 0 })), true)
  assert.equal(reportHasTradingLevels({ report: report({ candidate_setup: { entry_price: '47126.7' } }) }), true)
  assert.equal(reportHasTradingLevels(report({ entry_price: 10, candidate_setup: { entry_price: null } })), false)
})
