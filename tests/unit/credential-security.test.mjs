import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

function options(overrides={}) {
  let script=readFileSync(new URL('../../src/views/profile/CredentialForm.vue',import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]
  const scope={...overrides}
  script=script.replace(/^import (.*?) from ['"][^'"]+['"]$/gm,(_,names)=>{
    for (const item of names.replace(/[{}]/g,'').split(',')) {
      const name=item.trim().split(/\s+as\s+/).pop()
      if (!(name in scope)) scope[name]=()=>({})
    }
    return ''
  })
  vm.runInNewContext(script.replace('export default','result ='),scope)
  return scope.result
}

test('Tiger forwards both key formats and does not replace a localized error with a generic toast', async () => {
  const sent = []
  const toasts = []
  const component = options({
    showToast: toast => toasts.push(toast),
    brokerApi: { connect: async (id, payload) => {
      sent.push({ id, ...payload })
      throw Object.assign(new Error('test'), { localizedMessage: 'localized key error' })
    } }
  })
  const state = {
    isTiger: true, isDirectBroker: true, $t: key => key,
    form: { exchange_id: 'tiger', name: 'test', tiger_id: 't', account_id: 'a', private_key: ' ', license: '', environment: 'paper' }
  }
  for (const method of ['validate', 'connectBroker', 'credentialPayload']) state[method] = component.methods[method].bind(state)
  assert.equal(state.validate(), false)
  assert.equal(toasts.pop().message, 'broker_mobile.credentialsRequired')
  for (const privateKey of ['YWJjZA==', ['-----BEGIN', 'PRIVATE KEY-----\nYWJjZA==\n-----END', 'PRIVATE KEY-----'].join(' ')]) {
    state.form.private_key = ' ' + privateKey + ' '
    await component.methods.submit.call(state)
    assert.equal(sent.at(-1).id, 'tiger')
    assert.equal(sent.at(-1).environment, 'paper')
    assert.equal(sent.at(-1).privateKey, privateKey)
    assert.equal(state.saving, false)
  }
  assert.equal(toasts.length, 0)
})

test('switching between Tiger and Forthright does not carry a private key across brokers', () => {
  const component = options()
  const state = { form: { exchange_id: 'tiger', private_key: 'test' }, environmentOptions: [] }
  component.methods.onSelectExchange.call(state, { value: 'tiger' })
  assert.equal(state.form.private_key, 'test')
  component.methods.onSelectExchange.call(state, { value: 'forthright' })
  assert.equal(state.form.private_key, '')
})

test('successful credential save clears sensitive fields before leaving',async()=>{
  let sent
  const component=options({brokerApi:{connect:async(id,payload)=>{sent=payload}}})
  const state={form:{private_key:'private-marker',trade_password:'password-marker',exchange_id:'forthright'},isDirectBroker:true,validate:()=>true,$t:key=>key,$router:{replace:()=>{assert.equal(state.form.private_key,'')}}}
  state.credentialPayload=()=>({...state.form})
  state.clearCredentialSecrets=component.methods.clearCredentialSecrets.bind(state)
  state.connectBroker=component.methods.connectBroker.bind(state)
  await component.methods.submit.call(state)
  assert.equal(sent.private_key,'private-marker')
  assert.equal(state.form.trade_password,'')
  state.form.private_key='later-marker'
  component.beforeUnmount.call(state)
  assert.equal(state.form.private_key,'')
})

test('failed save never logs an Axios error containing the submitted key',async()=>{
  const logs=[]
  const component=options({console:{error:(...args)=>logs.push(args)},brokerApi:{connect:async()=>{throw {config:{data:{privateKey:'private-marker'}},message:'failed'}}}})
  const state={form:{exchange_id:'forthright'},isDirectBroker:true,validate:()=>true,credentialPayload:()=>({}),$t:key=>key}
  state.connectBroker=component.methods.connectBroker.bind(state)
  await component.methods.submit.call(state)
  assert.equal(logs.length,0)
  assert.equal(state.saving,false)
})
