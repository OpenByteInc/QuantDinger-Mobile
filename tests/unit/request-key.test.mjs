import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequestKey } from '../../src/utils/requestKey.js'

function withCrypto(crypto, run) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: crypto })
  try {
    run()
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor)
    else delete globalThis.crypto
  }
}

test('prefers a Web Crypto UUID for the request key', () => {
  const uuid = '02fbc466-0a7a-441a-bc54-30221991d0fd'
  withCrypto({ randomUUID: () => uuid }, () => assert.equal(createRequestKey(), uuid))
})

test('uses Web Crypto random bytes when randomUUID is unavailable', () => {
  const getRandomValues = bytes => {
    assert.equal(bytes.length, 16)
    return bytes.fill(0x0a)
  }
  withCrypto({ getRandomValues }, () => assert.equal(createRequestKey(), '0a'.repeat(16)))
})

test('does not issue a request key without Web Crypto', () => {
  withCrypto(undefined, () => assert.throws(createRequestKey, /Web Crypto is unavailable/))
})
