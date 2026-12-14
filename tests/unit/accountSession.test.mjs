import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createPinia, defineStore, setActivePinia } from 'pinia'

const read = path => readFileSync(new URL('../../src/' + path, import.meta.url), 'utf8')

test('sign-out clears account state and retires late responses without resetting preferences', () => {
  const source = read('stores/index.js').replace(/^import .*$/gm, '').replace('export default pinia', '').replaceAll('export const', 'const')
  const data = new Map()
  const storage = { setItem: (key, value) => data.set(key, value), getItem: key => data.get(key), removeItem: key => data.delete(key) }
  const stores = new Function('createPinia', 'defineStore', 'localStorage', 'normalizeThemeColor', 'initialLocale',
    source + '\nreturn { pinia, useUserStore, useAiAnalysisStore, useCredentialsStore, useNotificationStore, useQuickTradeStore, useSettingsStore }'
  )(createPinia, defineStore, storage, () => 'blue', 'en-US')
  setActivePinia(stores.pinia)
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
