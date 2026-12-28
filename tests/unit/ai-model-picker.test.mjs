import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { rememberAiModel, resolveAiModel } from '../../src/utils/aiModelPreference.mjs'

const source = readFileSync(new URL('../../src/components/AiModelPicker.vue', import.meta.url), 'utf8')

function picker(overrides = {}, options = ['off', 'on']) {
  const props = { modelValue: 'current', reasoning: 'on', disabled: false, ...overrides }
  const open = { value: true }, capability = { value: options ? { options } : null }, events = []
  const emit = (...event) => events.push(event)
  const method = name => {
    const definition = source.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`))?.[0]
    assert.ok(definition, `${name} handler exists`)
    return new Function('props', 'emit', 'open', 'capability', 'models', 'userId', 'rememberAiModel', `return ${definition}`)(
      props, emit, open, capability, { value: [{ id: 'current' }, { id: 'another' }] }, { value: 7 }, rememberAiModel)
  }
  return { open, events, select: method('select'), selectReasoning: method('selectReasoning') }
}

test('choosing a different model updates selection, resets incompatible reasoning and closes', () => {
  const p = picker()
  p.select('another')
  assert.deepEqual(p.events, [['update:modelValue', 'another'], ['update:reasoning', '']])
  assert.equal(p.open.value, false)
})

test('choosing the current model closes without clearing its reasoning preference', () => {
  const p = picker()
  p.select('current')
  assert.deepEqual(p.events, [])
  assert.equal(p.open.value, false)
})

test('valid thinking choices including default update and close', () => {
  for (const option of ['', 'off', 'on']) {
    const p = picker()
    p.selectReasoning(option)
    assert.deepEqual(p.events, [['update:reasoning', option]])
    assert.equal(p.open.value, false)
  }
  const p = picker({}, ['low', 'high'])
  p.selectReasoning('high')
  assert.deepEqual(p.events, [['update:reasoning', 'high']])
  assert.equal(p.open.value, false)
})

test('unsupported thinking choices never change the selection', () => {
  for (const options of [null, ['off', 'on']]) {
    const p = picker({}, options)
    p.selectReasoning('high')
    assert.deepEqual(p.events, [])
    assert.equal(p.open.value, true)
  }
})

test('a disabled picker cannot change model or reasoning', () => {
  const p = picker({ disabled: true })
  p.select('another')
  p.selectReasoning('off')
  assert.deepEqual(p.events, [])
})

test('catalog changes return the refresh promise only for signed-in users', async () => {
  const script = source.slice(source.indexOf('watch(modelCatalogVersion'), source.indexOf('onActivated(restoreModel)'))
  const user = { token: '' }
  let refresh
  let requests = 0
  const watch = (_, callback) => { refresh = callback }
  const load = async () => ++requests
  new Function('watch', 'modelCatalogVersion', 'user', 'load', script)(watch, {}, user, load)
  await refresh()
  assert.equal(requests, 0)
  user.token = 'session'
  assert.equal(await refresh(), 1)
})

test('a cold reload resolves the account before restoring its last enabled model', async t => {
  const saved = new Map()
  globalThis.localStorage = { getItem: key => saved.get(key), setItem: (key, id) => saved.set(key, id) }
  t.after(() => { delete globalThis.localStorage })
  picker().select('another')
  assert.deepEqual([...saved.values()], ['another'])
  const script = source.slice(source.indexOf('let sequence ='), source.indexOf('watch(() => user.token'))
  const run = async (account, enabled = ['current', 'another']) => {
    const user = { token: 'session', setUserInfo(info) { this.userInfo = info } }
    const events = []
    const env = {
      user, userId: { get value() { return user.userInfo?.id } },
      aiChatApi: { getModels: async () => ({ data: { default_model: 'current', models: enabled.map(id => ({ id })) } }) },
      authApi: { getInfo: async () => ({ data: { id: account } }) },
      error: {}, loading: {}, props: { modelValue: '' }, models: {}, resolveAiModel,
      emit: (...args) => events.push(args)
    }
    await new Function(...Object.keys(env), script + '\nreturn load()')(...Object.values(env))
    assert.equal(env.error.value, false)
    return events
  }
  assert.deepEqual(await run(7), [['update:modelValue', 'another'], ['update:reasoning', '']])
  assert.equal((await run(8))[0][1], 'current')
  assert.equal((await run(7, ['current']))[0][1], 'current')
  assert.deepEqual([...saved.values()], ['another'])
})

test('blocked storage and anonymous sessions do not interfere with selection', () => {
  const models = [{ id: 'm' }]
  assert.equal(resolveAiModel(undefined, models, '', 'm'), 'm')
  assert.equal(resolveAiModel(7, models, '', 'missing'), '')
  assert.equal(resolveAiModel(7, models, 'm', ''), 'm')
  assert.doesNotThrow(() => rememberAiModel(7, 'm'))
})
