import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'vite'
import { messages } from '../../src/locales/messages.js'
import { localePacks } from '../../scripts/locale-packs.mjs'

test('the mobile entry ships English and each additional language is its own complete chunk', async () => {
  const [result] = await build({
    configFile: false,
    envFile: false,
    logLevel: 'silent',
    plugins: [localePacks()],
    build: {
      lib: { entry: 'src/locales/packs.js', formats: ['es'] },
      minify: false,
      write: false
    }
  })
  const chunks = result.output.filter(file => file.type === 'chunk')
  const entry = chunks.find(file => file.isEntry)
  assert.equal(entry.dynamicImports.length, Object.keys(messages).length - 1)
  const asModule = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
  let source = entry.code
  for (const chunk of chunks.filter(file => !file.isEntry)) {
    source = source.replaceAll('./' + chunk.fileName, asModule(chunk.code))
  }
  const { englishMessages, loadMessages } = await import(asModule(source))
  assert.deepEqual(englishMessages, messages['en-US'])
  for (const [lang, expected] of Object.entries(messages)) {
    if (lang !== 'en-US') assert.deepEqual(await loadMessages(lang), expected, lang)
  }
})
