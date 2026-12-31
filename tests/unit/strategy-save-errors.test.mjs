import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { messages } from '../../src/locales/messages.js'
import { strategySaveError } from '../../src/utils/strategySaveError.js'

const view = readFileSync(new URL('../../src/views/trading/CreateStrategy.vue', import.meta.url), 'utf8')
const submit = view.slice(view.indexOf('    async submit() {'), view.indexOf('</script>')).trim().split(/\r?\n  }\r?\n}\)/)[0]
const translate = locale => key => key.split('.').reduce((value, part) => value?.[part], messages[locale]) || key

test('all mobile locales translate product, broker and pool errors without provider details', () => {
  for (const locale of Object.keys(messages)) {
    const t = translate(locale)
    for (const key of [
      'strategyV2.instrumentResolutionAmbiguous', 'strategyV2.instrumentUnavailableForAccount',
      'strategyV2.universeNotFound', 'strategyV2.universeHistoryUnavailable', 'strategyV2.universeTooLarge',
      'market.assetNotFound', 'market.assetAmbiguous', 'brokerAccounts.forthright.lotUnavailable'
    ]) {
      const result = strategySaveError(key, { universe: 'POOL:demo', exchange_id: 'forthright', token: 'private' }, t)
      assert.match(result, /^POOL:demo · FORTHRIGHT — /)
      assert.doesNotMatch(result, /strategyV2|market\.|brokerAccounts|private|undefined/)
      assert.ok(!result.includes(t('strategyV2.saveFailed')))
    }
    assert.equal(strategySaveError('strategyV2.generationInvalid', null, t), t('strategyV2.saveFailed'))
  }
})

test('create and edit each show a single localized failure and keep the form open', async () => {
  const api = readFileSync(new URL('../../src/api/index.js', import.meta.url), 'utf8')
  for (const line of ["http.post('/api/strategies', payload,", 'http.put(`/api/strategies/${id}`, payload,']) {
    assert.ok(api.includes(line + ' { suppressErrorToast: true }'))
  }
  for (const isEditMode of [true, false]) {
    const notices = []
    const deployment = { symbol: 'ETH/USDT', exchange_id: 'binance', market_type: 'swap' }
    const msg = 'strategyV2.instrumentUnavailableForAccount'
    const strategyApi = {
      create: async () => { throw Object.assign(new Error('HTTP 400'), { response: { data: { msg, data: { deployment } } } }) },
      update: async () => { throw Object.assign(new Error('failure'), { backendMessage: msg, deployment }) }
    }
    const methods = new Function('strategyApi', 'strategySaveError', 'showToast', 'return ({' + submit + '})')(
      strategyApi, strategySaveError, notice => notices.push(notice)
    )
    const vm = {
      ...methods, isEditMode, sourceId: 2, editId: 3, activeNotificationChannels: ['app'],
      form: { name: 'test', executionMode: 'live', credentialId: 8, disclaimer: true, initialCapital: 1000 },
      $t: translate('zh-CN'), payload: () => ({}), persistRuntimeSource: async () => true
    }
    await vm.submit()
    assert.equal(vm.submitting, false)
    assert.equal(notices.length, 1)
    assert.equal(notices[0].message, `ETH/USDT · BINANCE · 永续合约 — ${vm.$t(msg)}`)
  }
})
