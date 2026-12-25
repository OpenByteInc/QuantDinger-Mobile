import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../../src/components/ForthrightUnlock.vue', import.meta.url), 'utf8')
const response = state => ({ code: 1, data: { state } })
function setup(api) {
  const script = source.match(/<script setup>([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm, '')
  const props = { credentialId: 18, refreshVersion: 0 }, watchers = []
  let teardown, poll, stopped = false
  const scope = {
    ref: value => ({ value }), watch: (read, callback) => watchers.push(callback),
    defineEmits: () => () => {}, defineProps: () => props, useI18n: () => ({ t: key => key }), brokerApi: api,
    startVisiblePolling: (refresh, options) => { poll = { refresh, ...options }; return () => { stopped = true } },
    onBeforeUnmount: callback => { teardown = callback }
  }
  vm.runInNewContext(script + '\nresult = { restore, unlock, phase, code, message, busy, checking, root, password, blocked, expanded, togglePanel, retryOpen, toggleRetry }', scope)
  return { ...scope.result, props, watchers, poll, teardown: () => teardown(), stopped: () => stopped }
}

test('account disclosure never submits and clears sensitive inputs on collapse and account change', async () => {
  let status = 'unknown'
  const state = setup({
    authorization: async () => response(status),
    unlock: () => assert.fail('A disclosure is not an unlock request')
  })
  await state.restore()
  assert.equal(state.expanded.value, false)
  state.togglePanel()
  assert.equal(state.expanded.value, true)
  state.password.value = 'example'
  state.togglePanel()
  assert.equal(state.password.value, '')
  status = 'needs_sms'
  await state.poll.refresh()
  assert.equal(state.expanded.value, true)
  state.code.value = '1234'
  state.togglePanel()
  assert.equal(state.code.value, '')
  await state.poll.refresh()
  assert.equal(state.expanded.value, false)
  assert.equal(state.blocked.value, true)
  state.togglePanel()
  state.props.credentialId++
  status = 'verified'
  await state.watchers[0]()
  assert.equal(state.expanded.value, false)
  assert.equal(state.phase.value, 'unlocked')
})

test('switching inline authorization steps never unlocks or reuses hidden input', async () => {
  let calls = 0
  const state = setup({
    authorization: async () => response('needs_sms'),
    unlock: async () => { calls++; throw new Error('brokerAccounts.forthright.secondAuthRequired') }
  })
  state.props.inline = true
  await state.restore()
  state.code.value = 'test'
  state.toggleRetry()
  assert.equal(state.retryOpen.value, true)
  assert.equal(state.code.value, '')
  state.password.value = 'example'
  await state.poll.refresh()
  assert.equal(state.retryOpen.value, true)
  state.toggleRetry()
  assert.equal(state.password.value, '')
  assert.equal(state.retryOpen.value, false)
  assert.equal(calls, 0)
  state.toggleRetry()
  await state.unlock('')
  assert.equal(calls, 1)
  assert.equal(state.retryOpen.value, false)
  assert.equal(state.phase.value, 'verify')
  assert.equal(state.blocked.value, true)
  state.toggleRetry()
  state.props.credentialId++
  await state.watchers[0]()
  assert.equal(state.retryOpen.value, false)
})

test('a password challenge blocks trading until a separate SMS verification succeeds', async () => {
  const calls = []
  const state = setup({ unlock: async (...args) => {
    calls.push(args)
    if (!args[1]) throw new Error('brokerAccounts.forthright.secondAuthRequired')
    return { data: { authorization: { state: 'verified' } } }
  } })
  state.password.value = 'temporary'
  await state.unlock('')
  assert.equal(state.phase.value, 'verify')
  assert.equal(state.blocked.value, true)
  assert.equal(state.password.value, '')
  state.code.value = '1234'
  await state.unlock(state.code.value)
  assert.deepEqual(calls, [[18, '', 'temporary'], [18, '1234', '']])
  assert.equal(state.blocked.value, false)
  assert.equal(state.code.value, '')
})

test('mobile sends a replacement only with a new password and never with a code', async () => {
  const api = fs.readFileSync(new URL('../../src/api/index.js', import.meta.url), 'utf8')
  const body = api.match(/unlock: (\(credentialId,[\s\S]*?\{ suppressErrorToast: true \}\)),/)[1]
  const unlock = vm.runInNewContext(body, { brokerRequest: (...args) => args[3] })
  assert.equal(unlock(18, '', 'updated').saveTradePassword, true)
  assert.equal(unlock(18, '1234', 'updated').saveTradePassword, undefined)
  assert.equal(unlock(18).saveTradePassword, undefined)
  const calls = []
  const state = setup({ unlock: async (...args) => {
    calls.push(args)
    return { data: { authorization: { state: 'verified' } } }
  } })
  state.password.value = 'new-test-value'
  await state.unlock('')
  await state.unlock('')
  assert.deepEqual(calls, [[18, '', 'new-test-value'], [18, '', '']])
})

test('mobile restores historical verification and polls the new SMS requirement without unlocking', async () => {
  let latest = 'verified'
  const state = setup({ authorization: async id => {
    assert.equal(id, 18)
    return response(latest)
  }, unlock: () => assert.fail('A status read must not unlock') })
  await state.restore()
  assert.equal(state.phase.value, 'unlocked')
  latest = 'needs_sms'
  await state.poll.refresh()
  assert.equal(state.phase.value, 'verify')
  state.code.value = '1234'
  await state.poll.refresh()
  assert.equal(state.code.value, '1234')
  assert.equal(state.busy.value, false)
})

test('an old status response cannot overwrite a completed manual verification', async () => {
  let finish
  const state = setup({ authorization: () => new Promise(resolve => { finish = resolve }), unlock: async () => ({ code: 1, data: { authorization: { state: 'verified' } } }) })
  const pending = state.restore()
  await state.unlock('1234')
  finish(response('needs_sms'))
  await pending
  assert.equal(state.phase.value, 'unlocked')
  assert.equal(state.checking.value, false)
})

test('a failed manual re-verification clears the historical green state', async () => {
  const state = setup({ unlock: async () => { throw new Error('brokerAccounts.forthright.unlockRequired') } })
  state.phase.value = 'unlocked'
  await state.unlock('')
  assert.equal(state.phase.value, 'idle')
  assert.equal(state.message.value, 'brokerAccounts.forthright.unlockRequired')
})

test('broker SMS errors expose the verification form and keep the broker error code', async () => {
  const state = setup({ unlock: async () => {
    const error = new Error('localized message')
    error.response = { data: { error: 'brokerAccounts.forthright.secondAuthRequired' } }
    throw error
  } })
  await state.unlock('')
  assert.equal(state.phase.value, 'verify')
  assert.equal(state.busy.value, false)
})

test('switching accounts ignores stale reads and SMS responses, even when returning to the same account', async () => {
  let finishRead, finishUnlock, reads = 0
  const state = setup({
    authorization: () => ++reads === 1 ? new Promise(resolve => { finishRead = resolve }) : Promise.resolve(response('unknown')),
    unlock: () => new Promise(resolve => { finishUnlock = resolve })
  })
  const read = state.restore(), unlock = state.unlock('1234')
  state.code.value = '1234'
  state.props.credentialId = 19
  await state.watchers[0]()
  state.props.credentialId = 18
  await state.watchers[0]()
  finishRead(response('verified')); finishUnlock({ code: 1, data: {} })
  await Promise.all([read, unlock])
  assert.equal(state.phase.value, 'idle')
  assert.equal(state.code.value, '')
  assert.equal(state.busy.value, false)
})

test('manual verification respects a newer broker rejection preserved by the server', async () => {
  const state = setup({ unlock: async () => ({ code: 1, data: { authorization: { state: 'needs_sms' } } }) })
  await state.unlock('1234')
  assert.equal(state.phase.value, 'verify')
})

test('refreshing reads status only and does not interrupt an active SMS submission', async () => {
  let reads = 0, finish
  const state = setup({ authorization: async () => { reads++; return response('unknown') }, unlock: () => new Promise(resolve => { finish = resolve }) })
  await state.watchers[1]()
  const pending = state.unlock('1234')
  await state.watchers[1]()
  assert.equal(reads, 1)
  assert.equal(state.busy.value, true)
  finish({ code: 1, data: {} })
  await pending
  assert.equal(state.busy.value, false)
})

test('polling stops on teardown and late responses cannot restore the verification state', async () => {
  let finish
  const state = setup({ authorization: () => new Promise(resolve => { finish = resolve }) })
  assert.equal(Boolean(state.poll.enabled()), false)
  state.root.value = { getClientRects: () => [{}] }
  assert.equal(state.poll.enabled(), true)
  const pending = state.restore()
  assert.equal(state.poll.enabled(), false)
  state.code.value = '1234'
  state.teardown()
  finish(response('verified'))
  await pending
  assert.equal(state.stopped(), true)
  assert.equal(state.code.value, '')
  assert.equal(state.phase.value, 'idle')
})

test('re-verification remains available after success and account refresh is connected', () => {
  const button = source.match(/<van-button[^>]*@click="unlock\(''\)"[^>]*>/)?.[0]
  assert.ok(button)
  assert.doesNotMatch(button, /v-if|v-show/)
  assert.match(source, /brokerAccounts\.forthright\.reverify/)
  const detail = fs.readFileSync(new URL('../../src/views/profile/CredentialDetail.vue', import.meta.url), 'utf8')
  assert.match(detail, /:refresh-version="authorizationRefresh"/)
  assert.match(detail, /authorizationRefresh\.value\+\+/)
})
