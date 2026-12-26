import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const api = readFileSync(new URL('../../src/api/index.js', import.meta.url), 'utf8')
const view = readFileSync(new URL('../../src/views/trading/CreateStrategy.vue', import.meta.url), 'utf8')

test('the ordinary mobile picker and detail exclude managed investments from older servers', async () => {
  const managed = { id: 3, name: 'AI', template_key: 'ai_investment' }
  const normal = { id: 1, name: 'AI', asset_type: 'script' }
  const items = [managed, normal, { id: 2, templateKey: 'ai_investment' }]
  const http = { get: async (_, config) => ({ data: config ? items.find(item => item.id === config.params.id) : { items } }) }
  const code = api.slice(api.indexOf('const isManagedSource'), api.indexOf('export const marketApi'))
  const sources = runInNewContext(code.replace('export const', 'const') + '\nscriptSourceApi', {
    http, t: key => key, unwrapItems: data => data.items
  })
  assert.deepEqual((await sources.getList()).data, [normal])
  await assert.rejects(sources.getDetail(3), /create_source_load_failed/)
  assert.equal((await sources.getDetail(1)).data, normal)
})

test('old managed links cannot load a source or enter the ordinary editor', async () => {
  const code = view.slice(view.indexOf('    async loadEdit()'), view.indexOf('    async loadSource(id)'))
  const methods = runInNewContext('({' + code + '})', {
    strategyApi: { getDetail: async () => ({ data: { trading_config: { ai_investment: { model: 'demo' } } } }) }
  })
  let destination
  const page = { $route: { query: { edit: 4, source_id: 3 } }, sources: [{ id: 7 }],
    $router: { replace: route => { destination = route } } }
  await methods.loadEdit.call(page)
  assert.equal(destination.name, 'StrategyDetail')
  assert.equal(destination.params.id, 4)
  await methods.loadSourceFromRoute.call(page)
})
