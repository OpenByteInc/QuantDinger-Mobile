import { resolve } from 'node:path'
import { messages } from '../src/locales/messages.js'

const prefix = 'virtual:mobile-locale/'
const languages = Object.keys(messages).filter(lang => lang !== 'en-US')

// Precompute the merged catalogues once per build. Only the English fallback
// belongs to the entry bundle; the other locales ship with the app as chunks.
export function localePacks () {
  let entry
  return {
    name: 'mobile-locale-packs',
    apply: 'build',
    enforce: 'pre',
    configResolved ({ root }) {
      entry = resolve(root, 'src/locales/packs.js')
    },
    resolveId (id) {
      if (id.startsWith(prefix) && languages.includes(id.slice(prefix.length))) return '\0' + id
    },
    load (id) {
      if (id.startsWith('\0' + prefix)) {
        return 'export default ' + JSON.stringify(messages[id.slice(prefix.length + 1)])
      }
      if (resolve(id) !== entry) return
      const loaders = languages.map(lang => `"${lang}": () => import("${prefix}${lang}")`)
      return `
        export const englishMessages = ${JSON.stringify(messages['en-US'])}
        const loaders = { ${loaders.join(', ')} }
        export async function loadMessages (lang) {
          return (await loaders[lang]()).default
        }
      `
    }
  }
}
