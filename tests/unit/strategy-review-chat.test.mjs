import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import { renderMobileMarkdown, escapeMarkdownHtml } from '../../src/utils/mobileMarkdown.mjs'
import { reviewAnswer, reviewReferences } from '../../src/utils/reviewAnswer.js'
import { highlightReviewValues } from '../../src/utils/reviewValueHighlight.js'
import messages from '../../src/locales/review-chat.js'

const source = readFileSync(new URL('../../src/components/StrategyReviewAssistant.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '').replace('export default', 'result =')
function create(api = {}) {
  const scope = { window: {}, AiModelPicker: {}, AiUsageReceipt: {}, TradeOptionPicker: {}, renderMobileMarkdown, escapeMarkdownHtml, reviewAnswer, reviewReferences, highlightReviewValues,
    strategyApi: { getReviewHistory: async () => ({ code: 1, data: [] }), ...api } }
  vm.runInNewContext(script, scope)
  const options = scope.result
  const view = { ...options.data(), strategyId: 107, $i18n: { locale: 'zh-CN' }, $t: key => key, $te: key => key in messages['zh-CN'], $refs: {}, $nextTick: fn => fn() }
  for (const [key, method] of Object.entries(options.methods)) view[key] = method.bind(view)
  for (const [key, getter] of Object.entries(options.computed)) Object.defineProperty(view, key, { get: getter.bind(view) })
  return { view, options }
}

test('opening a single trade starts an editable draft without resuming or submitting a conversation', () => {
  const calls = []
  const { view, options } = create({
    getReviewHistory: async () => { calls.push('history') },
    generateReview: async () => { calls.push('send') }
  })
  view.strategyName = 'Example'
  view.trade = { symbol: 'INTC', price: '57.1', timestamp: Date.now() - 40 * 86400000 }
  view.$t = (key, trade) => [key, trade.symbol, trade.price].join(' ')
  options.mounted.call(view)
  assert.deepEqual(calls, [])
  assert.equal(view.draft, 'live_detail.tradePrompt INTC 57.1')
  assert.equal(view.lookbackDays, '90')
  assert.equal(view.tradeOutsideWindow, false)
  view.lookbackDays = '7'
  assert.equal(view.tradeOutsideWindow, true)
  view.newConversation()
  assert.equal(view.selectedTrade, null)
  assert.equal(view.draft, '')
})

test('saved review labels stay tied to each evidence window when the next question changes range', () => {
  const { view } = create()
  view.$t = (key, values) => String(values.days)
  view.formatTime = value => String(value)
  const message = { role: 'assistant', created_at: 123, context: { window: { start: 1000, end: 1000 + 86400 * 90 } } }
  view.lookbackDays = '7'
  assert.equal(view.reviewPeriodLabel(message), '90 · 123')
  assert.equal(view.reviewPeriodLabel({ role: 'assistant', lookback_days: 30 }), '30')
  assert.equal(view.reviewPeriodLabel({ role: 'assistant', context: {} }), '')
  assert.equal(view.reviewPeriodLabel({ role: 'user', created_at: 123 }), '')
})

test('review sends the PC conversation contract and continues saved history', async () => {
  const requests = []
  const { view } = create({ generateReview: async (id, payload) => {
    requests.push({ id, payload })
    return { code: 1, data: { history_saved: true, history_id: 58, conversation: [{ role: 'user', content: payload.message }, { role: 'assistant', content: 'Review', proposals: [{ id: 'p1' }] }] } }
  } })
  Object.assign(view, { model: 'model-from-account', reasoning: 'high', lookbackDays: '7', draft: 'Why loss?' })
  await view.send()
  assert.deepEqual(JSON.parse(JSON.stringify(requests[0])), { id: 107, payload: { message: 'Why loss?', parent_report_id: null, lookback_days: 7, include_ai: true, model: 'model-from-account', reasoning_choice: 'high', language: 'zh-CN' } })
  assert.equal(view.messages[1].proposals[0].id, 'p1')
  view.draft = 'How to validate?'
  await view.send()
  assert.equal(requests[1].payload.parent_report_id, 58)
  assert.equal(view.loading, false)
})

test('failed request restores question and previous messages, keeps charged usage', async () => {
  const { view } = create({ generateReview: async () => ({ code: 0, ai_usage: { charged_credits: 2 } }) })
  Object.assign(view, { model: 'model', draft: 'Follow up', messages: [{ role: 'assistant', content: 'Old answer' }] })
  await view.send()
  assert.equal(view.draft, 'Follow up')
  assert.equal(view.messages.length, 1)
  assert.equal(view.messages[0].content, 'Old answer')
  assert.equal(view.failedUsage.charged_credits, 2)
  assert.equal(view.error, 'reviewChat.failed')
  assert.equal(view.loading, false)
})

test('unsaved conversations cannot continue until a fresh conversation starts', async () => {
  let calls = 0
  const { view } = create({ generateReview: async () => { calls++; return { code: 1, data: { history_saved: false, conversation: [{ role: 'assistant', content: 'Unsaved' }] } } } })
  Object.assign(view, { model: 'model', draft: 'Question' })
  await view.send()
  assert.equal(view.unsaved, true)
  assert.equal(view.error, 'reviewChat.saveFailed')
  view.draft = 'Another question'; await view.send(); assert.equal(calls, 1)
  view.newConversation(); assert.equal(view.unsaved, false); assert.equal(view.historyId, null)
})

test('late replies are ignored after the component unmounts', async () => {
  let resolve
  const { view, options } = create({ generateReview: () => new Promise(done => { resolve = done }) })
  Object.assign(view, { model: 'model', draft: 'Question' })
  const pending = view.send()
  options.beforeUnmount.call(view)
  resolve({ code: 1, data: { history_saved: true, history_id: 99, conversation: [{ content: 'Stale' }] } })
  await pending
  assert.equal(view.historyId, null)
  assert.equal(view.messages[0].content, 'Question')
})

test('history restores conversations, scope, and legacy review text', async () => {
  const { view } = create({ getReviewHistory: async (_, query) => query.report_id ? { code: 1, data: { history_id: 8, lookback_days: 90, ai: { summary: 'Legacy summary', issues: [{ interpretation: 'Cause', proposed_change: 'Change', tradeoff: 'Risk' }] } } } : { code: 1, data: [{ id: 8 }] } })
  await view.loadHistory(true)
  assert.equal(view.historyLoading, false)
  assert.equal(view.historyId, 8)
  assert.equal(view.lookbackDays, '90')
  assert.match(view.messages[0].content, /Legacy summary[\s\S]*Cause[\s\S]*Change[\s\S]*Risk/)
})

test('history failure remains visible and can be retried', async () => {
  let calls = 0
  const { view } = create({ getReviewHistory: async () => ++calls === 1 ? { code: 0 } : { code: 1, data: [] } })
  await view.loadHistory(true)
  assert.equal(view.error, 'reviewChat.historyFailed')
  assert.equal(view.historyLoading, false)
  await view.loadHistory(true)
  assert.equal(view.error, '')
})

test('rapid history selection cannot restore the older result', async () => {
  let old
  const { view } = create({ getReviewHistory: async (_, query) => query.report_id === 1 ? new Promise(done => { old = done }) : { code: 1, data: { history_id: 2, conversation: [{ role: 'assistant', content: 'Latest' }] } } })
  const previous = view.selectHistory(1)
  await view.selectHistory(2)
  old({ code: 1, data: { history_id: 1, conversation: [{ content: 'Older' }] } })
  await previous
  assert.equal(view.historyId, 2)
  assert.equal(view.messages[0].content, 'Latest')
})

test('model, loading, empty questions and 20-round limit prevent extra requests', async () => {
  let calls = 0
  const { view } = create({ generateReview: async () => { calls++ } })
  view.draft = 'Question'; await view.send()
  view.model = 'model'; view.historyLoading = true; await view.send()
  view.historyLoading = false; view.draft = ' '; await view.send()
  view.draft = 'Question'; view.messages = Array.from({ length: 40 }, () => ({ content: 'Previous' })); await view.send()
  assert.equal(calls, 0)
  assert.equal(view.error, 'reviewChat.limit')
})

test('review prose is escaped, citation metadata is extracted, code remains intact', () => {
  const { view } = create()
  const blocks = view.markdown('<img src=x onerror=alert(1)> **Return 12%** [trade:9]\n\n```js\nconst x = "[facts]";\n```')
  assert.doesNotMatch(blocks[0].html, /<img|onerror="/)
  assert.match(blocks[0].html, /review-key-value/)
  assert.doesNotMatch(blocks[0].html, /\[trade:9\]/)
  assert.match(blocks[1].code, /\[facts\]/)
  assert.deepEqual(reviewReferences({ content: '[trade:9]', evidence_refs: ['facts'], proposals: [{ evidence_refs: ['trade:9', 'source'] }] }), ['facts', 'trade:9', 'source'])
})

test('review copy covers all five app locales', () => {
  const keys = [...source.matchAll(/'(reviewChat\.[\w.]+)'/g)].map(match => match[1]).filter(key => !key.endsWith('.'))
  keys.push(...['why', 'adjust', 'risk', 'validate'].map(key => 'reviewChat.prompt.' + key))
  for (const locale of ['zh-CN', 'zh-TW', 'en-US', 'ja-JP', 'ko-KR']) for (const key of keys) assert.ok(messages[locale][key], `${locale}: ${key}`)
})
