export function localModelDraft(catalog, url, item) {
  const existing = catalog.channels.find(c => c.base_url === url)
  if (existing && existing.provider !== 'ollama') throw new Error('duplicate_channel_endpoint')
  const saved = existing?.models.find(m => m.id === item.id)
  return {
    ...saved,
    id: item.id,
    max_input: saved?.max_input ?? item.max_input,
    max_output: saved?.max_output ?? item.max_output,
    rates: { ...item.rates, ...saved?.rates },
    reasoning: item.reasoning ?? saved?.reasoning,
    json_mode: item.json_mode ?? saved?.json_mode
  }
}

function nextLocalChannelId(channels) {
  const used = new Set(channels.map(channel => channel.id))
  let id = 'ollama'
  for (let suffix = 2; used.has(id); suffix++) {
    id = 'ollama-' + suffix
  }
  return id
}

export function activateLocalModel(catalog, url, model) {
  const channels = catalog.channels.slice()
  const index = channels.findIndex(c => c.base_url === url)
  const previous = channels[index]
  if (previous && previous.provider !== 'ollama') throw new Error('duplicate_channel_endpoint')
  const id = previous?.id || nextLocalChannelId(channels)
  const models = previous?.models.slice() || []
  const row = models.findIndex(m => m.id === model.id)
  const enabled = { ...model, enabled: true, usage_verified: true }
  models[row < 0 ? models.length : row] = enabled
  channels[index < 0 ? channels.length : index] = {
    id, provider: 'ollama', base_url: url, enabled: true, default_model: model.id, models
  }
  return { ...catalog, channels, selected_channel: id }
}

export function localModelError(error) {
  if (error.response?.status === 403) return 'forbidden'
  const code = error.response?.data?.msg || error.message
  const messages = {
    model_discovery_docker_localhost: 'errorDockerLocalhost',
    model_discovery_local_unreachable: 'errorLocalNetwork',
    model_discovery_network: 'errorLocalNetwork',
    model_discovery_timeout: 'errorLocalNetwork',
    model_discovery_not_supported: 'unsupported',
    model_discovery_redirect: 'unsupported',
    invalid_model_catalog: 'unsupported',
    duplicate_channel_endpoint: 'duplicate',
    catalog_revision_conflict: 'conflict',
    invalid_ollama_url: 'errorLocalUrl',
    model_usage_not_verified: 'limits',
    invalid_model_limit: 'limits'
  }
  return Object.hasOwn(messages, code) ? messages[code] : 'failed'
}
