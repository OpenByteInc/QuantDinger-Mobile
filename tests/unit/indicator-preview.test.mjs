import assert from 'node:assert/strict'
import test from 'node:test'
import { createIndicatorPreviewDirective } from '../../src/utils/indicatorPreviewDirective.mjs'

const preview = '/api/indicator/preview-images/u7-i19-0123456789abcdef.jpg'
const image = () => new Blob(['preview'], { type: 'image/jpeg' })
function element () {
  const el = Object.assign(new EventTarget(), {
    src: '', dataset: {}, events: [],
    closest () { return null },
    removeAttribute () { this.src = '' }
  })
  el.addEventListener('error', event => el.events.push(event.type))
  return el
}

test('generated previews use the authenticated fetcher and a blob URL', async () => {
  const calls = []
  const directive = createIndicatorPreviewDirective(async (url, signal) => {
    calls.push({ url, signal })
    return image()
  })
  const el = element()
  await directive.inserted(el, { value: preview })
  assert.equal(calls[0].url, preview)
  assert.ok(calls[0].signal instanceof AbortSignal)
  assert.match(el.src, /^blob:/)
  assert.equal(el.dataset.indicatorPreview, 'pending')
  el.dispatchEvent(new Event('load'))
  assert.equal(el.dataset.indicatorPreview, 'ready')
  await directive.update(el, { value: preview })
  assert.equal(calls.length, 1)
  directive.unbind(el)
})

test('external images and fallback assets never receive the authenticated client', async () => {
  const directive = createIndicatorPreviewDirective(() => assert.fail('credentials must not leave the API'))
  for (const value of [
    'https://example.com' + preview,
    '//example.com' + preview,
    '/assets/fallback.svg',
    'data:image/png;base64,AAAA',
    preview + '?redirect=https://example.com'
  ]) {
    const el = element()
    await directive.mounted(el, { value })
    assert.equal(el.src, value)
    assert.equal(el.loading, 'lazy')
    directive.unmounted(el)
  }
})

test('a delayed private image cannot replace a newer source', async () => {
  let finish
  let signal
  const directive = createIndicatorPreviewDirective((url, currentSignal) => {
    signal = currentSignal
    return new Promise(resolve => { finish = resolve })
  })
  const el = element()
  const pending = directive.mounted(el, { value: preview })
  await directive.updated(el, { value: '/assets/fallback.svg' })
  finish(image())
  await pending
  assert.equal(signal.aborted, true)
  assert.equal(el.src, '/assets/fallback.svg')
  assert.deepEqual(el.events, [])
  directive.unmounted(el)
})

test('unmount revokes loaded object URLs', async t => {
  const revoke = t.mock.method(URL, 'revokeObjectURL')
  const directive = createIndicatorPreviewDirective(async () => image())
  const el = element()
  await directive.mounted(el, { value: preview })
  const objectUrl = el.src
  directive.unmounted(el)
  assert.equal(revoke.mock.calls[0].arguments[0], objectUrl)
})

test('unmounted in-flight requests cannot restore private images', async () => {
  let finish
  const directive = createIndicatorPreviewDirective(() => new Promise(resolve => { finish = resolve }))
  const el = element()
  const pending = directive.inserted(el, { value: preview })
  directive.unbind(el)
  finish(image())
  await pending
  assert.equal(el.src, '')
  assert.deepEqual(el.events, [])
})

test('authorization errors and unexpected payloads trigger the existing image fallback', async () => {
  for (const fetcher of [
    async () => { throw { response: { status: 404 } } },
    async () => { throw { response: { status: 403 } } },
    async () => new Blob([], { type: 'image/jpeg' }),
    async () => new Blob(['denied'], { type: 'application/json' })
  ]) {
    const directive = createIndicatorPreviewDirective(fetcher)
    const el = element()
    await directive.mounted(el, { value: preview })
    assert.equal(el.src, '')
    assert.deepEqual(el.events, ['error'])
    directive.unmounted(el)
  }
})

test('only nearby images download, with at most three requests and no stale queued work', async t => {
  let notify
  const scrollRoot = {}
  const observed = new Set()
  globalThis.IntersectionObserver = class {
    constructor (callback, { root }) {
      assert.equal(root, scrollRoot)
      this.root = root
      notify = callback
    }
    observe (el) { observed.add(el) }
    unobserve (el) { observed.delete(el) }
  }
  t.after(() => { delete globalThis.IntersectionObserver })
  const calls = []
  const directive = createIndicatorPreviewDirective(url => new Promise(resolve => calls.push({ url, resolve })))
  const rows = Array.from({ length: 10 }, element)
  const src = i => preview.replace('i19', 'i' + (i + 1))
  rows.forEach((el, i) => {
    el.closest = selector => selector === '.app-main' ? scrollRoot : null
    directive.mounted(el, { value: src(i) })
  })
  assert.equal(observed.size, 10)
  assert.equal(calls.length, 0)
  notify(rows.slice(0, 6).map(target => ({ target, isIntersecting: true })))
  assert.deepEqual(calls.map(call => call.url), [src(0), src(1), src(2)])
  notify([{ target: rows[3], isIntersecting: false }])
  directive.unmounted(rows[4])
  calls[0].resolve(image())
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls[3].url, src(5))
  await directive.updated(rows[6], { value: 'https://example.com/cover.png' })
  notify([{ target: rows[6], isIntersecting: true }])
  calls.slice(1).forEach(call => call.resolve(image()))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 4)
  rows.forEach(el => directive.unmounted(el))
  assert.equal(observed.size, 0)
})

test('transient errors retry once, and unmount cancels a delayed retry', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let attempts = 0
  const directive = createIndicatorPreviewDirective(async () => {
    attempts++
    if (attempts === 1) throw { response: { status: 503 } }
    throw { code: 'ECONNABORTED' }
  })
  const el = element()
  await directive.mounted(el, { value: preview })
  assert.deepEqual(el.events, [])
  t.mock.timers.tick(600)
  await new Promise(resolve => setImmediate(resolve))
  t.mock.timers.tick(600)
  assert.equal(attempts, 2)
  assert.deepEqual(el.events, ['error'])
  directive.unmounted(el)
  await directive.mounted(el, { value: preview })
  directive.unmounted(el)
  t.mock.timers.tick(600)
  assert.equal(attempts, 3)
})
