import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { computed, nextTick, reactive, watch } from 'vue'
import { createPinia, defineStore, setActivePinia } from 'pinia'
import * as notificationDetail from '../../src/utils/notificationDetail.js'

const source = readFileSync(new URL('../../src/views/profile/Notifications.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace(/^import .*\r?\n/gm, '')
  .replace('export default', 'return')
const storeSource = readFileSync(new URL('../../src/stores/index.js', import.meta.url), 'utf8')
  .split('export const useNotificationStore =')[1].split('export const useWatchlistStore =')[0]

function records(count = 130) {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    signal_type: index < 125 ? 'open_long' : 'security_login',
    created_at: 1700000000 + index,
    is_read: 0
  }))
}

function harness(t, items = records(), overrides = {}) {
  setActivePinia(createPinia())
  const useNotificationStore = new Function('defineStore', `return ${storeSource}`)(defineStore)
  const store = useNotificationStore()
  store.setNotifications(items)
  const api = {
    getNotifications: async () => ({ data: items }),
    getUnreadNotificationCount: async () => ({ data: items.length }),
    markNotificationRead: async () => ({}),
    markAllNotificationsRead: async () => ({}),
    ...overrides
  }
  const environment = { strategyApi: api, useNotificationStore, AppPagination: {}, ...notificationDetail }
  const component = new Function(...Object.keys(environment), script)(...Object.values(environment))
  const vm = reactive({ ...component.data(), $t: key => key, $nextTick: nextTick, $refs: {} })
  for (const [name, method] of Object.entries(component.methods)) vm[name] = method.bind(vm)
  for (const [name, getter] of Object.entries(component.computed)) {
    const value = computed(() => getter.call(vm))
    Object.defineProperty(vm, name, { get: () => value.value, configurable: true })
  }
  const stops = Object.entries(component.watch).map(([name, handler]) => watch(() => vm[name], handler.bind(vm), { flush: 'sync' }))
  t.after(() => stops.forEach(stop => stop()))
  return { vm, store, api }
}

test('notification pages cover every loaded record exactly once in newest-first order', t => {
  const { vm, store } = harness(t)
  assert.equal(vm.pageCount, 13)
  const ids = []
  for (let page = 1; page <= vm.pageCount; page++) {
    vm.currentPage = page
    assert.equal(vm.displayedNotifications.length, 10)
    ids.push(...vm.displayedNotifications.map(item => item.id))
  }
  assert.deepEqual(ids, Array.from({ length: 130 }, (_, index) => 130 - index))
  assert.equal(store.unreadCount, 130)
})

test('category changes reset the page and paginate only matching records, including empty categories', t => {
  const { vm } = harness(t)
  vm.currentPage = 13
  vm.activeCategory = 'signal'
  assert.equal(vm.currentPage, 1)
  assert.equal(vm.pageCount, 13)
  vm.currentPage = 13
  assert.deepEqual(vm.displayedNotifications.map(item => item.id), [5, 4, 3, 2, 1])
  vm.activeCategory = 'system'
  assert.equal(vm.currentPage, 1)
  assert.equal(vm.pageCount, 1)
  assert.equal(vm.displayedNotifications.length, 5)
  vm.activeCategory = 'alert'
  assert.equal(vm.pageCount, 1)
  assert.equal(vm.displayedNotifications.length, 0)
  assert.equal(vm.filteredUnreadCount, 0)
  assert.deepEqual(vm.categoryFilters.map(filter => filter.count), [130, 0, 0, 125, 5])
})

test('refresh returns to the first page and a shrinking feed cannot leave a blank last page', async t => {
  const { vm, store, api } = harness(t)
  vm.currentPage = 13
  store.setNotifications(records(11))
  assert.equal(vm.currentPage, 2)
  assert.equal(vm.displayedNotifications.length, 1)
  api.getNotifications = async () => ({ data: records(25) })
  api.getUnreadNotificationCount = async () => ({ data: 25 })
  await vm.onRefresh()
  assert.equal(vm.currentPage, 1)
  assert.equal(vm.displayedNotifications.length, 10)
  assert.equal(vm.loading, false)
  assert.equal(vm.refreshing, false)
  store.setNotifications([])
  assert.equal(vm.currentPage, 1)
  assert.equal(vm.pageCount, 1)
})

test('failed refresh preserves the current page and its existing records for retry', async t => {
  const { vm } = harness(t, records(), { getNotifications: async () => { throw new Error('Offline') } })
  t.mock.method(console, 'error', () => {})
  vm.currentPage = 3
  await vm.onRefresh()
  assert.equal(vm.currentPage, 3)
  assert.equal(vm.loadFailed, true)
  assert.equal(vm.loading, false)
  assert.equal(vm.displayedNotifications[0].id, 110)
})

test('reading a notification updates unread counts without moving or dropping records', async t => {
  const { vm, store } = harness(t)
  vm.currentPage = 2
  const ids = vm.displayedNotifications.map(item => item.id)
  await vm.markRead(vm.displayedNotifications[0])
  assert.equal(store.unreadCount, 129)
  assert.equal(vm.filteredUnreadCount, 129)
  assert.equal(vm.currentPage, 2)
  assert.deepEqual(vm.displayedNotifications.map(item => item.id), ids)
})

test('mark-all-read prevents duplicate requests and only marks records after success', async t => {
  let finish
  let calls = 0
  const { vm, store } = harness(t, records(), {
    markAllNotificationsRead: () => { calls++; return new Promise(resolve => { finish = resolve }) }
  })
  vm.currentPage = 2
  const request = vm.markAllRead()
  await vm.markAllRead()
  assert.equal(calls, 1)
  assert.equal(vm.markingAllRead, true)
  assert.equal(store.unreadCount, 130)
  finish()
  await request
  assert.equal(vm.markingAllRead, false)
  assert.equal(store.unreadCount, 0)
  assert.equal(vm.filteredUnreadCount, 0)
  assert.equal(vm.currentPage, 2)
  await vm.markAllRead()
  assert.equal(calls, 1)
})
