import assert from 'node:assert/strict'
import test from 'node:test'
import { activateLocalModel, localModelDraft, localModelError } from '../../src/utils/localModels.mjs'
import messages from '../../src/locales/local-models.js'

const url = 'http://host.docker.internal:11434/v1'
const item = { id: 'team/qwen3.5:4b', rates: { input: '0', output: '0' }, max_input: 3072, max_output: 1024 }
const catalog = { revision: 19, selected_channel: 'ollama', channels: [
  { provider: 'custom', base_url: 'https://models.example/v1', id: 'ollama', has_key: true }
] }

test('activating a discovered model keeps revision, other connections and local drafts separate', () => {
  const draft = localModelDraft(catalog, url, item)
  draft.max_input = 8192
  const next = activateLocalModel(catalog, url, draft)
  assert.equal(next.revision, 19)
  assert.equal(catalog.channels.length, 1)
  assert.equal(next.selected_channel, 'ollama-2')
  assert.deepEqual(next.channels[0], catalog.channels[0])
  const channel = next.channels[1]
  assert.equal(channel.provider, 'ollama')
  assert.equal(channel.default_model, item.id)
  assert.equal(channel.api_key, undefined)
  assert.equal(channel.models[0].max_input, 8192)
  assert.ok(channel.models[0].enabled && channel.models[0].usage_verified)
  assert.equal(item.max_input, 3072)
  assert.equal(draft.enabled, undefined)
})

test('local channel IDs fill gaps and stay stable when a known endpoint is selected again', () => {
  const original = { channels: [] }
  const first = activateLocalModel(original, url, item)
  assert.equal(first.selected_channel, 'ollama')
  const occupied = { channels: ['ollama-4', 'ollama', 'ollama-2'].map(id => ({
    id, provider: 'custom', base_url: 'https://' + id + '.example/v1'
  })) }
  const next = activateLocalModel(occupied, url, item)
  assert.equal(next.selected_channel, 'ollama-3')
  const saved = next.channels.find(c => c.base_url === url)
  const reopened = activateLocalModel({ channels: [saved] }, url, item)
  assert.equal(reopened.selected_channel, 'ollama-3')
  assert.equal(reopened.channels.length, 1)
})

test('switching the default preserves existing rates, token budgets and other enabled models', () => {
  const saved = activateLocalModel(catalog, url, { ...item, rates: { input: '9', output: '6' }, max_input: 6000 })
  const draft = localModelDraft(saved, url, item)
  assert.equal(draft.max_input, 6000)
  assert.equal(draft.rates.input, '9')
  const changed = activateLocalModel(saved, url, { ...item, id: 'another:7b' })
  assert.equal(changed.channels.length, 2)
  assert.equal(changed.channels[1].models.length, 2)
  assert.equal(changed.channels[1].default_model, 'another:7b')
  assert.equal(saved.channels[1].models.length, 1)
  assert.equal(activateLocalModel(changed, url, draft).channels[1].models.length, 2)
})

test('cannot repurpose a custom channel or expose backend error details', () => {
  assert.throws(() => activateLocalModel(catalog, catalog.channels[0].base_url, item), /duplicate_channel_endpoint/)
  assert.equal(localModelError({ response: { status: 403 } }), 'forbidden')
  assert.equal(localModelError({ response: { data: { msg: 'catalog_revision_conflict' } } }), 'conflict')
  assert.equal(localModelError({ message: 'internal details' }), 'failed')
  for (const code of ['model_discovery_docker_localhost', 'model_discovery_local_unreachable', 'invalid_ollama_url']) {
    const key = localModelError({ response: { data: { msg: code } } })
    assert.notEqual(key, 'failed')
    for (const copy of Object.values(messages)) assert.ok(copy[key])
  }
})
