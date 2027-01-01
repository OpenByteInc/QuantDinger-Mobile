import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const api = readFileSync(new URL('../../src/api/index.js', import.meta.url), 'utf8')
const view = readFileSync(new URL('../../src/views/trading/CreateStrategy.vue', import.meta.url), 'utf8').replace(/\r\n/g, '\n')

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

test('personal scripts and portfolios can be selected and configured for live use without a backtest', async () => {
  const between = (start, end) => view.slice(view.indexOf(start), view.indexOf(end))
  const code = [
    between('    async loadSources()', '    sourceItemDescription(item)'),
    between('    async loadSource(id)', '    parseObject(value)'),
    between('    async persistRuntimeSource()', '    buildParameterValues(values'),
    between('    payload() {', '\n  }\n})\n</script>')
  ].join('\n')
  for (const asset_type of ['script', 'portfolio_strategy']) {
    const source = { id: 22, name: 'My strategy', asset_type, metadata: {} }
    const saved = []
    const routes = []
    const messages = []
    const methods = runInNewContext('({' + code + '})', {
      scriptSourceApi: {
        getList: async () => ({ data: [source] }),
        getDetail: async id => ({ data: id === source.id ? source : null }),
        compile: async id => ({ data: { sourceId: id } })
      },
      strategyApi: { create: async payload => saved.push(payload) },
      showToast: ({ message }) => messages.push(message)
    })
    const page = {
      ...methods,
      $t: key => key, $router: { replace: async route => routes.push(route) },
      form: { executionMode: 'live', name: '', credentialId: 7, initialCapital: 5000, disclaimer: false },
      activeNotificationChannels: ['email'], notificationSettings: {},
      syncRuntimeDraft () {}, applyParameterDefaults () {}, applyDeploymentRiskDefaults () {},
      normalizeContractFields () {}, rememberSource () {}
    }
    await page.loadSources()
    await page.selectSource(page.sources[0])
    assert.equal(page.manifest.sourceId, source.id)
    assert.equal(routes[0].query.source_id, String(source.id))
    await page.submit()
    assert.equal(messages[0], 'script_strategy.live_disclaimer_required')
    assert.equal(saved.length, 0)
    page.form.disclaimer = true
    await page.submit()
    assert.equal(saved.length, 1)
    assert.equal(saved[0].sourceId, source.id)
    assert.equal(saved[0].executionMode, 'live')
    assert.equal(saved[0].credentialId, 7)
    assert.equal(routes[1], '/trading')
  }
})
