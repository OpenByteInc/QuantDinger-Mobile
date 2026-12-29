import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { resolveProfessionalTask } from '../../src/utils/professionalTask.mjs'
import { professionalReportArtifact } from '../../src/utils/professionalReport.js'

const { parse, compileScript } = createRequire(import.meta.url)('vue/compiler-sfc')
const source = readFileSync(new URL('../../src/views/ai-hub/index.vue', import.meta.url), 'utf8')
const { descriptor } = parse(source)
const ast = compileScript(descriptor, { id: 'copilot-recovery' }).scriptAst
const component = ast.find(node => node.type === 'ExportDefaultDeclaration').declaration
const methods = component.properties.find(node => node.key.name === 'methods').value.properties
const needed = ['activeComposerTask', 'selectExample', 'localizedActionLabel', 'handleCopilotAction', 'marketObservationRows', 'agentUsageAction', 'replyIssue', 'editableQuestion',
  'updatePendingMessage', 'revealStreamText', 'extractStreamText',
  'sendMessageStream', 'sendMessageReliable', 'replyRating', 'rateReply', 'canRateReply',
  'loadSession', 'loadSessionMemory', 'buildChatContext', 'snapshotFor', 'dailyEquity', 'selectTimeframe',
  'researchTimeframe', 'analysisTarget', 'messageEquity', 'fetchProfessionalAnalysis', 'onSymbolPicked',
  'professionalAnalysisError', 'retryProfessionalAnalysis', 'askAboutReport', 'reportReferenceId',
  'expandComposer', 'collapseComposer', 'handleReadingClick', 'scrollToBottom', 'nearLatestReply',
  'clearReportReference', 'checkReportTarget', 'applyRouteContext', 'handleComposerInput']
const code = methods.filter(node => needed.includes(node.key?.name))
  .map(node => descriptor.script.content.slice(node.start, node.end)).join(',')

function workspace(api) {
  return {
    ...new Function('aiChatApi', 'showToast', 'aiAnalysisApi', 'professionalReportEnvelope',
      'resolveProfessionalTask', 'professionalReportArtifact', 'return ({' + code + '})')(
      api, () => {}, api, report => report, resolveProfessionalTask, professionalReportArtifact),
    messages: [{ role: 'user', content: 'question' }, { role: 'assistant', localId: 'a', loading: true }],
    $t: key => key, text: { sending: 'sending' }, $nextTick() {},
    attachments: [], documents: [], composer: ''
  }
}

test('report follow-ups focus the referenced instrument and keep drafts while reading', () => {
  const vm = workspace({})
  let focused = false
  vm.$nextTick = fn => fn()
  vm.$refs = { composerInput: { focus() { focused = true }, blur() { focused = false } } }
  vm.context = { market: 'USStock', symbol: 'GILD', timeframe: '1D' }
  vm.equityVersion = { ...vm.context, id: 'unrelated' }
  vm.askAboutReport({ id: 42, report: {
    schema_version: 'professional_report_v1', instrument: { market: 'HKStock', symbol: '09636.HK' }
  } })
  assert.equal(focused, true)
  assert.equal(vm.composerExpanded, true)
  assert.equal(vm.buildChatContext().symbol, '09636.HK')
  assert.equal(vm.buildChatContext().equity_snapshot_id, undefined)
  vm.composer = 'question'
  vm.handleReadingClick({ target: { closest: () => null } })
  assert.equal(focused, false)
  assert.equal(vm.composerExpanded, false)
  vm.expandComposer()
  assert.equal(vm.draftReferencedReportId, 42)
  assert.equal(vm.composer, 'question')
})

test('switching research targets unlinks a report, clearing only the generated prompt', () => {
  const vm = workspace({})
  vm.context = { market: 'USStock', symbol: 'GILD', timeframe: '1D', holding: { holding_scope: 'paper' } }
  vm.refreshContextQuote = () => {}
  const instrument = { market: 'HKStock', symbol: '09636.HK' }
  const message = { id: 42, report: { schema_version: 'professional_report_v1', instrument } }
  vm.askAboutReport(message)
  assert.equal(vm.context.holding, undefined)
  vm.onSymbolPicked(instrument)
  assert.equal(vm.draftReferencedReportId, 42)
  assert.ok(vm.composer)
  vm.onSymbolPicked({ market: 'USStock', symbol: 'AAPL' })
  assert.equal(vm.draftReferencedReportId, null)
  assert.equal(vm.composer, '')
  vm.composer = 'draft'
  vm.askAboutReport(message)
  assert.equal(vm.composer, 'draft')
  vm.clearReportReference()
  assert.equal(vm.composer, 'draft')
  vm.askAboutReport(message)
  vm.handleComposerInput({ target: { value: 'edited draft' } })
  vm.$route = { query: { market: 'Crypto', symbol: 'BTC/USDT' } }
  vm.applyRouteContext()
  assert.equal(vm.draftReferencedReportId, null)
  assert.equal(vm.composer, 'edited draft')
  assert.equal(vm.buildChatContext().symbol, 'BTC/USDT')
})

test('streaming replies only follow the tail when the reader is near it', async () => {
  const vm = workspace({})
  const list = { scrollHeight: 1200, scrollTop: 100, clientHeight: 400 }
  vm.$refs = { messageList: list }
  vm.$nextTick = callback => callback?.()
  const pending = vm.messages[1]
  await vm.revealStreamText(pending, 'first')
  assert.equal(list.scrollTop, 100)
  list.scrollTop = 800
  await vm.revealStreamText(pending, ' second')
  assert.equal(list.scrollTop, 1200)
  assert.equal(pending.content, 'first second')
})

test('a long report opens at its title while ordinary messages stay at the bottom', () => {
  const vm = workspace({})
  vm.$nextTick = fn => fn()
  const last = { classList: { contains: name => name === 'report-row' }, offsetHeight: 760, getBoundingClientRect: () => ({ top: 186 }) }
  const list = { lastElementChild: last, scrollTop: 90, scrollHeight: 980, clientHeight: 400, getBoundingClientRect: () => ({ top: 56 }) }
  vm.$refs = { messageList: list }
  vm.scrollToBottom()
  assert.equal(list.scrollTop, 220)
  last.classList.contains = () => false
  vm.scrollToBottom()
  assert.equal(list.scrollTop, list.scrollHeight)
})

test('opening history drops an unedited portfolio preset and stale position scope', async () => {
  const vm = workspace({
    getHistory: async () => ({ data: { session: {}, messages: [] } }),
    getSessionMemory: async () => ({ data: { summary: {} } })
  })
  Object.assign(vm, {
    sessionLoadToken: 0, sessionId: null, $refs: {}, refreshContextQuote() {},
    composer: 'review', composerTask: { portfolioReviewScope: 'paper', prompt: 'review' },
    context: { market: 'Crypto', symbol: 'ABC', holding: { market: 'Crypto', symbol: 'ABC', holding_scope: 'live' } }
  })
  await vm.loadSession({ id: 7 })
  assert.equal(vm.sessionId, 7)
  assert.equal(vm.composer, '')
  assert.equal(vm.composerTask, null)
  assert.equal(vm.buildChatContext().holding_scope, undefined)
  assert.equal(vm.buildChatContext().symbol, '')
  assert.equal(vm.buildChatContext().market, '')
})

test('late session memory does not replace the newly selected conversation', async () => {
  let finish
  const vm = workspace({ getSessionMemory: () => new Promise(resolve => { finish = resolve }) })
  Object.assign(vm, { sessionLoadToken: 1, sessionId: 7 })
  const ready = vm.loadSessionMemory()
  vm.sessionId = 8
  vm.sessionLoadToken++
  vm.sessionMemory = { summary: { current: true } }
  finish({ data: { summary: { previous: true } } })
  await ready
  assert.deepEqual(vm.sessionMemory.summary, { current: true })
})

test('market evidence retains the dates on both sides of midnight and flags old quotes', () => {
  const vm = workspace({})
  const observations = [
    { symbol: 'ETH/USDT', observed_at_utc: '2026-12-10T16:00:00Z', reference_only: true },
    { symbol: 'BTC/USDT', venue: 'okx', timeframe: '1D', interval: {
      open: '2026-12-10T16:00:00Z', close_exclusive: '2026-12-11T16:00:00Z'
    } }
  ]
  const rows = vm.marketObservationRows({ actions: [{ type: 'agent_usage', payload: { observations } }] })
  assert.match(rows[0], /referenceOnly/)
  assert.match(rows[1], /okx.*2026-12-10 16:00:00Z.*2026-12-11 16:00:00Z/)
  assert.deepEqual(vm.marketObservationRows({}), [])
})

test('a throttled stream keeps partial text and never falls back to a second request', async () => {
  const text = 'X'.repeat(2000)
  let posts = 0
  const vm = workspace({
    streamMessage: async (_, receive) => {
      await receive('accepted', { session_id: 7 })
      await receive('delta', { text })
      await receive('error', { error_code: 'rate_limit_exceeded', ai_usage: { calls: 1 } })
    },
    sendMessage: () => { posts++ }
  })
  await vm.sendMessageReliable({}, vm.messages[1])
  assert.equal(posts, 0)
  assert.equal(vm.messages[1].streamWarning, 'ai_parity.rateLimited')
  assert.equal(vm.messages[1].content, text)
  assert.equal(vm.messages[1].ai_usage.calls, 1)
  assert.equal(vm.editableQuestion(vm.messages[1]), 'question')
  vm.composer = 'unfinished draft'
  assert.equal(vm.editableQuestion(vm.messages[1]), '')
})

test('ambiguous disconnect does not replay and history surfaces only unfinished requests', async () => {
  const vm = workspace({ streamMessage: async () => { throw new TypeError('disconnected') } })
  await assert.rejects(vm.sendMessageReliable({}, vm.messages[1]), /disconnected/)
  assert.equal(vm.replyIssue({ request_status: 'accepted' }), 'unfinished')
  assert.equal(vm.replyIssue({ request_status: 'insufficient_credits' }), 'creditLimit')
  assert.equal(vm.replyIssue({ request_status: 'stop' }), '')
  assert.equal(vm.replyIssue({ intent: 'interrupted' }), 'partialAnswer')
})

test('only completed replies can be rated, and a rejection restores the last choice', async () => {
  const calls = []
  const vm = workspace({ feedback: async (...args) => {
    calls.push(args)
    return { code: calls.length === 2 ? 0 : 1 }
  } })
  const msg = { role: 'assistant', id: 4, content: 'answer' }
  assert.equal(vm.canRateReply({ ...msg, intent: 'interrupted' }), false)
  assert.equal(vm.replyRating({ feedback: 'slow' }), 'unhelpful')
  const saving = vm.rateReply(msg, 'helpful')
  await vm.rateReply(msg, 'unhelpful')
  await saving
  await vm.rateReply(msg, 'helpful')
  assert.deepEqual(calls, [[4, 'helpful']])
  await vm.rateReply(msg, 'unhelpful')
  assert.equal(msg.feedback, 'helpful')
  await vm.rateReply(msg, 'unhelpful')
  assert.deepEqual(calls[2], [4, 'unhelpful'])
  assert.equal(msg.feedback, 'unhelpful')
})

test('new US/HK selections use daily evidence only for the selected listing and interval', () => {
  const vm = workspace({})
  vm.context = { market: 'Crypto', symbol: 'BTC/USDT', timeframe: '1H' }
  vm.selectTimeframe('USStock')
  assert.equal(vm.context.timeframe, '1D')
  Object.assign(vm.context, { market: 'USStock', symbol: 'SPCX' })
  vm.equityVersion = { market: 'USStock', symbol: 'SPCX', id: 'version-1' }
  assert.equal(vm.buildChatContext().equity_snapshot_id, 'version-1')
  assert.deepEqual(vm.snapshotFor({ ...vm.context, market: 'HKStock' }), {})
  assert.deepEqual(vm.snapshotFor({ ...vm.context, symbol: 'MSFT' }), {})
  vm.selectTimeframe('USStock', '1H')
  assert.equal(vm.buildChatContext().equity_snapshot_id, undefined)
  vm.selectTimeframe('HKStock')
  assert.equal(vm.context.timeframe, '1D')
  vm.selectTimeframe('Crypto')
  assert.equal(vm.context.timeframe, '1H')
})

test('expired previews never pin chat or new reports, even before a suspended timer runs', async () => {
  const vm = workspace({ analyze: async payload => payload })
  vm.context = { market: 'HKStock', symbol: '09636', timeframe: '1D' }
  vm.equityVersion = { ...vm.context, id: 'old', expiresAt: Date.now() - 1 }
  assert.equal(vm.buildChatContext().equity_snapshot_id, undefined)
  const request = await vm.fetchProfessionalAnalysis(vm.context)
  assert.equal(request.use_equity_context, true)
  assert.equal(request.equity_snapshot_id, undefined)
  vm.equityVersion = { ...vm.context, id: 'fresh', expiresAt: Date.now() + 600000 }
  assert.equal(vm.buildChatContext().equity_snapshot_id, 'fresh')
  assert.equal((await vm.fetchProfessionalAnalysis(vm.context)).equity_snapshot_id, 'fresh')
})

test('only daily professional reports opt into research, retaining matching evidence', async () => {
  const vm = workspace({ analyze: async payload => payload })
  const target = { market: 'USStock', symbol: 'MSFT', timeframe: '1d' }
  const first = await vm.fetchProfessionalAnalysis(target)
  assert.equal(first.prefer_background, true)
  assert.equal(first.timeframe, '1D')
  assert.equal(first.use_equity_context, true)
  assert.equal(first.equity_snapshot_id, undefined)
  vm.equityVersion = { ...target, id: 'v1' }
  assert.deepEqual(vm.snapshotFor(target), { equity_snapshot_id: 'v1' })
  const pinned = await vm.fetchProfessionalAnalysis(target)
  assert.equal(pinned.use_equity_context, true)
  assert.equal(pinned.equity_snapshot_id, 'v1')
  assert.deepEqual(vm.snapshotFor({ market: 'HKStock', symbol: '00700' }, true), { use_equity_context: true })
  assert.deepEqual(vm.snapshotFor({ ...target, timeframe: '30m' }, true), {})
  assert.deepEqual(vm.snapshotFor({ market: 'Crypto', symbol: 'BTC/USDT' }, true), {})
  vm.equityVersion = { ...target, disabled: true }
  assert.deepEqual(vm.snapshotFor(target, true), {})
  assert.deepEqual(vm.snapshotFor(target), {})
})

test('professional analysis keeps the selected crypto contract scoped to that request', async () => {
  const vm = workspace({ analyze: async payload => JSON.parse(JSON.stringify(payload)) })
  Object.assign(vm, { context: { timeframe: '1H' }, refreshContextQuote() {} })
  const product = { exchange_id: 'okx', market_type: 'swap', instrument_id: 'BTC-USDT-SWAP' }
  vm.onSymbolPicked({ market: 'Crypto', symbol: 'BTC/USDT', ...product })
  const selected = vm.analysisTarget()
  for (const [market, symbol] of [['CNStock', '600498'], ['HKStock', '09636'], ['USStock', 'AAPL'], ['Futures', 'MNQZ26']]) {
    vm.onSymbolPicked({ market, symbol })
    const payload = await vm.fetchProfessionalAnalysis(vm.analysisTarget())
    assert.equal(payload.market, market)
    assert.equal(payload.symbol, symbol)
    assert.equal(payload.response_contract, 'professional_report_v1')
    assert.equal(payload.use_equity_context, ['HKStock', 'USStock'].includes(market) || undefined)
    for (const key of Object.keys(product)) assert.ok(!(key in payload))
  }
  const retry = await vm.fetchProfessionalAnalysis(selected)
  for (const key of Object.keys(product)) assert.equal(retry[key], product[key])
})

test('professional retry localizes incomplete daily history and clears loading before saving', async () => {
  const vm = workspace({ analyze: async () => ({ code: 0, msg: 'equityResearch.notReady' }) })
  const msg = { reportTarget: { market: 'HKStock', symbol: '09636', timeframe: '1D' } }
  vm.$t = key => key === 'equityResearch.notReady' ? 'Daily data required' : key
  vm.persistLocalMessage = async saved => assert.equal(saved.reportLoading, false)
  vm.refreshSessionsSilently = async () => {}
  await vm.retryProfessionalAnalysis(msg)
  assert.equal(msg.reportError, 'Daily data required')
  assert.equal(vm.sending, false)
  assert.equal(vm.professionalAnalysisError({ response: { data: { msg: 'equityResearch.notReady' } } }), msg.reportError)
  assert.equal(vm.professionalAnalysisError({ localizedMessage: 'Server error', message: 'HTTP 500' }), 'Server error')
})

test('history restores daily equities without overwriting explicit intraday sessions', async () => {
  for (const [market, symbol, timeframe, expected] of [
    ['HKSTOCK', '00700', '', '1D'],
    ['USStock', 'MSFT', '1d', '1D'],
    ['HKStock', '01810.HK', '30m', '30m'],
    ['USStock', 'BRK.B', '4H', '4H'],
    ['Crypto', 'BTC/USDT', '1h', '1h']
  ]) {
    const vm = workspace({
      getHistory: async () => ({ data: { session: { context_market: market, context_symbol: symbol, context_timeframe: timeframe }, messages: [] } }),
      getSessionMemory: async () => ({ data: { summary: {} } })
    })
    Object.assign(vm, { sessionLoadToken: 0, sessionId: null, $refs: {}, refreshContextQuote() {} })
    await vm.loadSession({ id: 9 })
    vm.equityVersion = { ...vm.context, id: 'session-9' }
    assert.equal(vm.analysisTarget().timeframe, expected)
    assert.equal(vm.buildChatContext().timeframe, expected)
    assert.equal(vm.buildChatContext().equity_snapshot_id, expected === '1D' ? 'session-9' : undefined)
  }
})

test('ordinary chat shows the evidence actually saved for each turn', () => {
  const vm = workspace({})
  const equity = { market: 'HKStock', symbol: '00700.HK', id: 'archived' }
  const msg = { role: 'assistant', actions: [{ type: 'agent_usage', payload: { equity } }] }
  vm.context = { market: 'USStock', symbol: 'AAPL', timeframe: '1D' }
  assert.equal(vm.messageEquity(msg), equity)
  assert.equal(vm.messageEquity({ ...msg, report: {} }), null)
  assert.equal(vm.messageEquity({ ...msg, role: 'user' }), null)
})

test('only an unchanged, unambiguous quick question keeps its task ID across languages', () => {
  const vm = workspace({})
  vm.context = { market: 'USStock', symbol: 'MSFT' }
  const prompt = 'USStock:MSFT のトレンドを診断してください'
  vm.selectExample({ key: 'diagnose', prompt })
  assert.equal(vm.activeComposerTask(prompt, []).key, 'diagnose')
  assert.equal(vm.activeComposerTask(prompt + ' 不要查行情', []), null)
  assert.equal(vm.activeComposerTask(prompt, [{}]), null)
  vm.context.symbol = 'NVDA'
  assert.equal(vm.activeComposerTask(prompt, []), null)
})

test('action labels and partial type names never trigger analysis or report commands', () => {
  const vm = workspace({})
  vm.text.shareReport = 'share'
  assert.equal(vm.localizedActionLabel({ type: 'todo', label: 'shareholder summary' }), 'shareholder summary')
  assert.equal(vm.localizedActionLabel({ type: 'share_report', label: '共有' }), 'share')
  vm.isUnsupportedMobileAction = () => false
  vm.mobileActionRoute = () => null
  vm.runProfessionalAnalysis = () => assert.fail('unexpected launch')
  vm.handleCopilotAction({ type: 'scheduled_analysis', label: 'more' })
  assert.equal(vm.composer, 'more')
})
