import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { createI18n } from 'vue-i18n'
import { babelParse } from 'vue/compiler-sfc'
import { messages } from '../../src/locales/messages.js'

const flatten = (value, prefix = '', target = {}) => {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (child && typeof child === 'object') flatten(child, path, target)
    else target[path] = child
  }
  return target
}
const leaves = Object.fromEntries(Object.entries(messages).map(([locale, value]) => [locale, flatten(value)]))
const placeholders = value => [...new Set([...value.matchAll(/\{([A-Za-z_]\w*)\}/g)].map(match => match[1]))].sort()

test('the complete runtime catalog has matching keys, nonempty text and interpolation parameters', () => {
  const expected = Object.keys(leaves['en-US']).sort()
  for (const [locale, values] of Object.entries(leaves)) {
    assert.deepEqual(Object.keys(values).sort(), expected, `${locale}: runtime catalog keys`)
    for (const [key, value] of Object.entries(values)) {
      assert.equal(typeof value, 'string', `${locale}.${key}`)
      assert.ok(value.trim(), `${locale}.${key}: empty translation`)
      assert.deepEqual(placeholders(value), placeholders(leaves['en-US'][key]), `${locale}.${key}: placeholders`)
    }
  }
})

test('every runtime translation compiles with the application message compiler', context => {
  const errors = []
  context.mock.method(console, 'error', (...args) => errors.push(args.join(' ')))
  const i18n = createI18n({ legacy: false, locale: 'en-US', fallbackLocale: false, messages })
  for (const [locale, values] of Object.entries(leaves)) {
    for (const [key, value] of Object.entries(values)) {
      const params = Object.fromEntries(placeholders(value).map(name => [name, 'example']))
      i18n.global.t(key, params, { locale })
      assert.deepEqual(errors, [], `${locale}.${key}: invalid message syntax`)
    }
  }
  i18n.dispose()
})

const sourceFiles = directory => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const url = new URL(entry.name, directory)
  if (entry.isDirectory()) return entry.name === 'locales' ? [] : sourceFiles(new URL(`${entry.name}/`, directory))
  return /\.(vue|m?js)$/.test(entry.name) ? [url] : []
})

test('literal translation references resolve in the actual runtime catalog', () => {
  const missing = []
  for (const file of sourceFiles(new URL('../../src/', import.meta.url))) {
    const source = readFileSync(file, 'utf8')
    for (const match of source.matchAll(/(?:\$t|\bt)\(\s*(['"])([\w.-]+)\1\s*[,)]/g)) {
      if (!(match[2] in leaves['en-US'])) missing.push(`${file.pathname}: ${match[2]}`)
    }
  }
  assert.deepEqual(missing, [])
})

test('locale objects do not silently overwrite duplicate keys', () => {
  const directory = new URL('../../src/locales/', import.meta.url)
  const duplicates = []
  const visit = (node, file) => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'ObjectExpression') {
      const keys = new Set()
      for (const property of node.properties) {
        const key = property.computed ? undefined : property.key?.name ?? property.key?.value
        if (key === undefined) continue
        if (keys.has(key)) duplicates.push(`${file}:${property.loc.start.line}: ${key}`)
        keys.add(key)
      }
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(child => visit(child, file))
      else if (value && typeof value === 'object' && value.type) visit(value, file)
    }
  }
  for (const file of readdirSync(directory).filter(name => name.endsWith('.js'))) {
    visit(babelParse(readFileSync(new URL(file, directory), 'utf8'), { sourceType: 'module' }), file)
  }
  assert.deepEqual(duplicates, [])
})

test('research prompts are localized for all five languages', () => {
  const expected = Object.keys(messages['en-US'].research_home.prompts).sort()
  for (const [locale, value] of Object.entries(messages)) {
    assert.deepEqual(Object.keys(value.research_home.prompts).sort(), expected)
    if (locale === 'en-US') continue
    for (const key of expected) {
      assert.notEqual(value.research_home.prompts[key], messages['en-US'].research_home.prompts[key], `${locale}.${key}`)
    }
  }
})
