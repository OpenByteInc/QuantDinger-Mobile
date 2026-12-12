import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'

const { parse, compileScript } = createRequire(import.meta.url)('vue/compiler-sfc')
const source = readFileSync(new URL('../../src/views/ai-hub/index.vue', import.meta.url), 'utf8')
const { descriptor } = parse(source)
const ast = compileScript(descriptor, { id: 'copilot-recovery' }).scriptAst
const component = ast.find(node => node.type === 'ExportDefaultDeclaration').declaration
const methods = component.properties.find(node => node.key.name === 'methods').value.properties
const needed = ['marketObservationRows', 'agentUsageAction', 'replyIssue', 'editableQuestion',
  'updatePendingMessage', 'revealStreamText', 'extractStreamText',
  'sendMessageStream', 'sendMessageReliable', 'rateReply', 'canRateReply']
const code = methods.filter(node => needed.includes(node.key?.name))
  .map(node => descriptor.script.content.slice(node.start, node.end)).join(',')

function workspace(api) {
  return {
    ...new Function('aiChatApi', 'showToast', 'return ({' + code + '})')(api, () => {}),
    messages: [{ role: 'user', content: 'question' }, { role: 'assistant', localId: 'a', loading: true }],
    $t: key => key, text: { sending: 'sending' }, $nextTick() {}, scrollToBottom() {},
    attachments: [], documents: [], composer: ''
  }
}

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
    return { code: calls.length === 1 ? 1 : 0 }
  } })
  const msg = { role: 'assistant', id: 4, content: 'answer' }
  assert.equal(vm.canRateReply({ ...msg, intent: 'interrupted' }), false)
  const select = { value: 'helpful' }
  await vm.rateReply(msg, select)
  assert.deepEqual(calls, [[4, 'helpful']])
  select.value = 'off_topic'
  await vm.rateReply(msg, select)
  assert.equal(msg.feedback, 'helpful')
  assert.equal(select.value, 'helpful')
})
