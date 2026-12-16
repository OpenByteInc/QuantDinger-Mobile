import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createPinia, defineStore, setActivePinia } from 'pinia'
import { DEFAULT_THEME } from '../../src/config/index.js'
import { normalizeThemeColor, THEME_COLOR_STORAGE_KEY } from '../../src/utils/themeColors.js'

const read = path => readFileSync(new URL('../../src/' + path, import.meta.url), 'utf8')

test('sign-out clears account state and retires late responses without resetting preferences', () => {
  const source = read('stores/index.js').replace(/^import .*$/gm, '').replace('export default pinia', '').replaceAll('export const', 'const')
  const data = new Map()
  const storage = { setItem: (key, value) => data.set(key, value), getItem: key => data.get(key), removeItem: key => data.delete(key) }
  const stores = new Function('createPinia', 'defineStore', 'localStorage', 'normalizeThemeColor', 'initialLocale',
    'DEFAULT_THEME', 'THEME_COLOR_STORAGE_KEY', 'window',
    source + '\nreturn { pinia, useUserStore, useAiAnalysisStore, useCredentialsStore, useNotificationStore, useQuickTradeStore, useSettingsStore }'
  )(createPinia, defineStore, storage, normalizeThemeColor, 'en-US', DEFAULT_THEME, THEME_COLOR_STORAGE_KEY, { localStorage: storage })
  setActivePinia(stores.pinia)
  const settings = stores.useSettingsStore()
  assert.equal(settings.theme, 'dark')
  assert.equal(settings.accent, '#1890FF')
  settings.setTheme('light')
  settings.setAccent('#52C41A')
  settings.$reset()
  assert.equal(settings.theme, 'light')
  assert.equal(settings.accent, '#52C41A')
  const user = stores.useUserStore()
  const api = read('api/index.js')
  const stale = new Function('useUserStore', api.slice(api.indexOf('function isPreviousSession'), api.indexOf('http.interceptors.request.use')) + 'return isPreviousSession')(stores.useUserStore)
  user.setToken('first')
  const request = { sessionRevision: user.sessionRevision }
  stores.useSettingsStore().locale = 'ja-JP'
  stores.useAiAnalysisStore().setLastResult({ private: true })
  stores.useCredentialsStore().setItems([{ id: 1 }])
  stores.useNotificationStore().setUnreadCount(5)
  stores.useQuickTradeStore().setBalance(123)
  assert.equal(stale(request), false)
  user.logout()
  assert.equal(user.isLoggedIn, false)
  assert.equal(stores.useQuickTradeStore().balance, null)
  assert.equal(stores.useAiAnalysisStore().lastResult, null)
  assert.equal(stores.useNotificationStore().unreadCount, 0)
  assert.deepEqual(stores.useCredentialsStore().items, [])
  user.setToken('second')
  assert.equal(stale(request), true)
  assert.equal(stores.useSettingsStore().locale, 'ja-JP')
  assert.equal(settings.theme, 'light')
  assert.equal(settings.accent, '#52C41A')
})

test('profile skips purchases on deployments without a marketplace', async () => {
  const source = read('views/v2/ProfileHub.vue')
  const api = { marketplaceEnabled: async () => false }
  const load = new Function('marketApi', 'userStore', source.slice(source.indexOf('async function loadPurchases'), source.indexOf('function handleMenu')) + 'return loadPurchases')(api, { sessionRevision: 1 })
  assert.equal(await load(1), null)
  api.marketplaceEnabled = async () => true
  api.getMyPurchases = async ({ page }) => ({ data: { items: [page], total: 2 } })
  assert.deepEqual(await load(1), [1, 2])
})
