import test from 'node:test'
import assert from 'node:assert/strict'
import {protectionCapabilities, trailingPayload} from '../../src/utils/protectionCapabilities.js'

test('trailing percent is converted once and incompatible modes fail before submitting', () => {
  const cap=protectionCapabilities('binance','swap')
  assert.deepEqual(trailingPayload(2,5,cap), {trailing_stop_pct:0.02,trailing_activation_pct:0.05})
  for(const value of [NaN,Infinity,-1,0.01,11]) assert.throws(()=>trailingPayload(value,0,cap))
  assert.throws(()=>trailingPayload(0,5,cap))
  assert.throws(()=>trailingPayload(2,0,protectionCapabilities('bybit','swap')))
  assert.deepEqual(trailingPayload(2,5,cap,false), {trailing_stop_pct:0,trailing_activation_pct:0})
})

test('stock trailing uses limit entries and preserves venue restrictions', () => {
  for(const broker of ['ibkr','tiger']) {
    assert.equal(protectionCapabilities(broker,'USStock','market').trailing,false)
    assert.equal(protectionCapabilities(broker,'HKStock','limit').trailing,true)
    assert.throws(()=>trailingPayload(2,5,protectionCapabilities(broker,'USStock','limit')))
  }
  assert.equal(protectionCapabilities('webull','HKStock').fixed,false)
  assert.equal(protectionCapabilities('forthright','HKStock').fixed,false)
  assert.equal(protectionCapabilities('alpaca','USStock').trailing,false)
  for(const broker of ['gate','htx','okx','bitget']) assert.equal(protectionCapabilities(broker,'swap').trailing,true)
})

import {buildOrder} from '../../src/utils/tradeOrder.js'
import {buildStockOrder,validateStockOrder} from '../../src/utils/stockOrder.js'

test('mobile crypto forwards ratios and rejects unsupported percent trailing',()=>{
  const input={credentialId:1,symbol:'BTC/USDT',marketType:'swap',side:'buy',exchangeId:'htx',form:{amount:100,leverage:5,order_type:'market',trailingPercent:'2',trailingActivationPercent:'5'}}
  assert.equal(buildOrder(input).trailing_stop_pct,0.02)
  assert.throws(()=>buildOrder({...input,exchangeId:'bybit'}))
  assert.equal(buildOrder({...input,marketType:'spot'}).trailing_stop_pct,undefined)
})
test('mobile stock protection never attaches reverse entries to a portfolio sale',()=>{
  const input={symbol:'AAPL',market:'USStock',broker:'tiger',side:'buy',referencePrice:100,form:{orderType:'limit',price:100,quantity:2,riskEnabled:true,trailingPercent:'2'}}
  assert.equal(buildStockOrder(input).trailing_stop_pct,0.02)
  assert.equal(buildStockOrder({...input,side:'sell'}).trailing_stop_pct,undefined)
  const order=buildStockOrder({...input,form:{...input.form,slPrice:90}})
  assert.equal(validateStockOrder(order,{broker:'tiger'}),'quickTrade.protection.invalidParameters')
})


import {buildAlpacaOrder,validateAlpacaOrder} from '../../src/utils/alpacaOrder.js'

test('mobile Alpaca brackets validate whole shares and regular sessions',()=>{
  const form={type:'limit',price:100,quantity:2,riskEnabled:true,tpPrice:110,slPrice:90}
  const input={credentialId:1,symbol:'AAPL',side:'buy',form,referencePrice:100}
  const context={account:{buying_power:1000},price:100,ready:true}
  const order=buildAlpacaOrder(input)
  assert.equal(validateAlpacaOrder(order,context),'')
  assert.equal(order.stop_loss_price,90)
  for(const extra of [{quantity:0.5},{extendedHours:true},{quantity:0,inputMode:'amount',notional:100},{slPrice:NaN}]) {
    assert.equal(validateAlpacaOrder(buildAlpacaOrder({...input,form:{...form,...extra}}),context),'quickTrade.protection.invalidParameters')
  }
  assert.equal(buildAlpacaOrder({...input,side:'sell'}).stop_loss_price,undefined)
})

test('mobile stock rejects nonfinite and fractional protected orders before broker submission',()=>{
  const input={symbol:'AAPL',market:'USStock',broker:'webull',side:'buy',referencePrice:100,form:{orderType:'limit',price:100,quantity:0.5,riskEnabled:true,slPrice:90}}
  assert.equal(validateStockOrder(buildStockOrder(input),{broker:'webull'}),'quickTrade.protection.invalidParameters')
  const invalid=buildStockOrder({...input,broker:'tiger',form:{...input.form,quantity:2,slPrice:0,trailingPercent:NaN}})
  assert.equal(validateStockOrder(invalid,{broker:'tiger'}),'quickTrade.protection.invalidParameters')
})
