import assert from 'node:assert/strict'
import test from 'node:test'
import { reportHasTradingLevels, reportSummarySegments, reportResearchView } from '../../src/utils/professionalReport.js'

const report = risk_plan => ({ schema_version: 'professional_report_v1', risk_plan })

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
