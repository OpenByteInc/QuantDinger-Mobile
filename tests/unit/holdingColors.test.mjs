import test from 'node:test'
import assert from 'node:assert/strict'
import { categoryColor } from '../../src/views/asset-overview/holdingColors.mjs'

test('holding groups keep distinct colors and unknown categories use the fallback', () => {
  const types = ['Cash', 'HKStock', 'Crypto', 'USStock', 'contracts', 'Fund', 'Forex', 'CNStock', 'Futures', 'Other']
  assert.equal(new Set(types.map(categoryColor)).size, types.length)
  assert.equal(categoryColor('USStock'), '#3078ff')
  assert.equal(categoryColor('unknown'), categoryColor('Other'))
})
