import assert from 'node:assert/strict'
import test from 'node:test'
import { reportHasTradingLevels, reportSummarySegments } from '../../src/utils/professionalReport.js'

const report = risk_plan => ({ schema_version: 'professional_report_v1', risk_plan })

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
