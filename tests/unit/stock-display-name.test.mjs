import assert from 'node:assert/strict'
import test from 'node:test'
import { findStockDisplayName } from '../../src/utils/stockDisplayName.js'

test('uses the exact stock instead of a similar search result or another market', () => {
  const items = [
    {market:'USStock',symbol:'SPCXW',name:'Warrant'},
    {market:'Crypto',symbol:'SPCX',name:'Token'},
    {market:'USStock',symbol:'SPCX.US',name:'Stock name'}
  ]
  assert.equal(findStockDisplayName(items,'USStock','SPCX'),'Stock name')
  assert.equal(findStockDisplayName(items,'USStock','MSFT'),'')
})

test('matches Hong Kong code aliases and keeps the original localized name', () => {
  assert.equal(findStockDisplayName([{market:'HKStock',symbol:'00700.HK',name:'騰訊控股'}],'HKStock','700'),'騰訊控股')
})

test('skips missing names and symbol-only placeholders', () => {
  const items = [null,{symbol:'SPCX',name:'SPCX.US'},{symbol:'SPCX'},{symbol:'SPCX',name:'  Stock name  '}]
  assert.equal(findStockDisplayName(items,'USStock','SPCX'),'Stock name')
  assert.equal(findStockDisplayName(items.slice(0,3),'USStock','SPCX'),'')
  assert.equal(findStockDisplayName(items,'Crypto','SPCX'),'')
})
