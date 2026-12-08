import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createI18n } from 'vue-i18n'
import { messages } from '../../src/locales/messages.js'
import { apiErrorMessage } from '../../src/utils/apiError.js'
import { authErrorMessage, isAuthFeedbackRequest } from '../../src/utils/authError.js'

const apiSource = readFileSync(new URL('../../src/api/index.js', import.meta.url), 'utf8')
  .split('export const authApi =')[0]
  .replace(/^import .*\r?\n/gm, '')
  .replace(/\bexport /g, '')

function harness(locale = 'zh-CN') {
  const i18n = createI18n({ legacy: false, locale, fallbackLocale: false, messages })
  const t = (...args) => i18n.global.t(...args)
  const events = { toasts: [], redirects: [], logouts: 0 }
  const handlers = {}
  const env = {
    axios: { create: () => ({ interceptors: {
      request: { use() {} },
      response: { use: (success, failure) => Object.assign(handlers, { success, failure }) }
    } }) },
    showToast: value => events.toasts.push(value),
    resolveServerUrl: () => '',
    router: { currentRoute: { value: { path: '/market', fullPath: '/market' } }, replace: value => events.redirects.push(value) },
    useUserStore: () => ({ logout: () => events.logouts++ }),
    localStorage: { removeItem() {} },
    getLocale: () => locale,
    t, apiErrorMessage, authErrorMessage, isAuthFeedbackRequest,
    normalizeTrade: value => value
  }
  new Function(...Object.keys(env), apiSource)(...Object.values(env))
  return { ...handlers, ...events, events, t, dispose: () => i18n.dispose() }
}

const cases = [
  ['login', 401, 'Invalid credentials', 'auth_errors.invalid_credentials'],
  ['login', 400, 'Missing username/email or password', 'auth_errors.missing_credentials'],
  ['login', 400, 'This account was created with email verification code and has no password set. Please use email code login or set a password first in your profile settings.', 'auth_errors.email_code_login_required'],
  ['login', 400, 'auth_errors.password_not_set', 'auth_errors.email_code_login_required'],
  ['login', 403, 'Account is disabled', 'auth_errors.account_disabled'],
  ['login-code', 403, 'Account is pending activation', 'auth_errors.account_pending'],
  ['register', 400, 'Email already registered', 'auth_errors.email_registered'],
  ['register', 400, 'Username already taken', 'auth_errors.username_taken'],
  ['register', 403, 'Registration is disabled', 'auth_errors.registration_disabled'],
  ['send-code', 500, 'Email service is not configured', 'auth_errors.email_unavailable'],
  ['reset-password', 400, 'Verification code has expired', 'auth_errors.code_expired'],
  ['reset-password', 400, 'Failed to reset password', 'login.reset_fail'],
  ['reset-password', 400, 'Password reset failed', 'login.reset_fail'],
  ['mfa/verify-login', 401, 'Invalid or already used verification code', 'auth_errors.code_used'],
  ['mfa/verify-login', 401, 'MFA challenge expired or invalid', 'login.mfa_expired'],
  ['turnstile-clearance', 400, 'turnstile_clearance_expired', 'login.turnstile_fail']
]

test('authentication HTTP errors display translated toasts in all five languages', async () => {
  for (const locale of Object.keys(messages)) {
    const app = harness(locale)
    for (const [path, status, raw, key] of cases) {
      const error = { config: { url: `/api/auth/${path}` }, response: { status, data: { code: 0, msg: raw } } }
      await assert.rejects(app.failure(error), result => result === error)
      assert.equal(app.toasts.at(-1).message, app.t(key), `${locale}: ${raw}`)
      assert.equal(error.localizedMessage, app.t(key))
      assert.equal(error.backendMessage, raw)
      if (locale !== 'en-US') assert.notEqual(error.localizedMessage, raw)
    }
    assert.deepEqual(app.redirects, [])
    assert.equal(app.events.logouts, 0)
    app.dispose()
  }
})

test('HTTP 200 failure envelopes use the same translated messages as HTTP errors', async () => {
  for (const locale of Object.keys(messages)) {
    const app = harness(locale)
    for (const [path, , raw, key] of cases) {
      await assert.rejects(app.success({ status: 200, config: { url: `/api/auth/${path}` }, data: { code: 0, msg: raw } }), error => {
        assert.equal(error.localizedMessage, app.t(key))
        assert.equal(error.backendMessage, raw)
        return true
      })
      assert.equal(app.toasts.at(-1).message, app.t(key))
    }
    app.dispose()
  }
})

test('verification hints preserve remaining attempts and retry durations in every language', () => {
  for (const locale of Object.keys(messages)) {
    const app = harness(locale)
    const values = [
      ['Invalid verification code. 2 attempts remaining', 'auth_errors.code_attempts_remaining', { count: 2 }],
      ['Too many failed attempts. Please try again in 15 minutes', 'auth_errors.retry_minutes', { minutes: 15 }],
      ['Too many failed attempts from this IP. Try again in 7 minutes.', 'auth_errors.retry_minutes', { minutes: 7 }],
      ['Account temporarily locked due to too many failed attempts. Try again in 10 minutes.', 'auth_errors.retry_minutes', { minutes: 10 }],
      ['Please wait 60 seconds before requesting another code', 'auth_errors.retry_seconds', { seconds: 60 }]
    ]
    for (const [raw, key, params] of values) assert.equal(authErrorMessage(raw, app.t), app.t(key, params))
    app.dispose()
  }
})

test('unknown auth failures and validation envelopes use localized fallbacks instead of raw server text', () => {
  const app = harness()
  const fallbacks = { login: 'login.login_fail', register: 'login.register_fail', 'send-code': 'login.code_send_fail', 'reset-password': 'login.reset_fail', 'mfa/verify-login': 'login.mfa_failed' }
  for (const [path, key] of Object.entries(fallbacks)) {
    assert.equal(authErrorMessage({ msg: 'Unexpected provider exception' }, app.t, { url: `/api/auth/${path}` }), app.t(key))
  }
  assert.equal(authErrorMessage({ errors: { json: { email: ['Not a valid email address.'] } } }, app.t), app.t('auth_errors.invalid_request'))
  assert.equal(authErrorMessage({ msg: 'Unknown limit' }, app.t, { status: 429 }), app.t('auth_errors.rate_limited'))
  assert.equal(authErrorMessage({ msg: 'Internal traceback' }, app.t, { status: 500 }), app.t('api_errors.server_error'))
  assert.equal(authErrorMessage({ error_code: 'INVALID_CREDENTIALS' }, app.t), app.t('auth_errors.invalid_credentials'))
  assert.equal(authErrorMessage({ msg: 'login.email_invalid' }, app.t), app.t('login.email_invalid'))
  app.dispose()
})

test('authentication localization preserves success, MFA challenge and non-auth session handling', async () => {
  const app = harness()
  for (const data of [{ token: 'test-token' }, { mfa_required: true, challenge_id: 'test-challenge' }]) {
    const body = { code: 1, data }
    assert.equal(app.success({ config: { url: '/api/auth/login' }, data: body }), body)
  }
  const credentialError = { config: { url: '/api/auth/login', suppressErrorToast: true }, response: { status: 401, data: { msg: 'Invalid credentials' } } }
  await assert.rejects(app.failure(credentialError))
  assert.equal(app.toasts.length, 0)
  const sessionError = { config: { url: '/api/auth/info' }, response: { status: 401, data: { msg: 'Expired token' } } }
  await assert.rejects(app.failure(sessionError))
  assert.equal(app.toasts.at(-1).message, app.t('api_errors.unauthorized'))
  assert.deepEqual(app.redirects, [{ path: '/login', query: { redirect: '/market' } }])
  assert.equal(app.events.logouts, 1)
  app.dispose()
})

test('login inline MFA and fallback result messages also pass through localization', async () => {
  const source = readFileSync(new URL('../../src/views/login/index.vue', import.meta.url), 'utf8')
    .match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace(/^import .*\r?\n/gm, '')
    .replace('export default', 'return')
  const toasts = []
  const component = new Function('authErrorMessage', 'showToast', source)(authErrorMessage, value => toasts.push(value))
  const app = harness()
  const page = { $t: app.t, handleTurnstileError() {} }
  for (const [key, method] of Object.entries(component.methods)) page[key] = method.bind(page)
  assert.equal(page.authMessage({ msg: 'Invalid credentials' }, 'login.login_fail'), '用户名、邮箱或密码错误')
  assert.equal(page.authMessage({ response: { data: { msg: 'Invalid verification code' } } }, 'login.mfa_failed'), '验证码错误')
  await page.handleAuthResult({ code: 0, msg: 'Invalid credentials' })
  assert.equal(toasts.at(-1).message, '用户名、邮箱或密码错误')
  assert.doesNotMatch(source, /(?:message:|this\.mfaError\s*=)\s*(?:res\??\.msg|err\?\.response\?\.data\?\.msg)/)
  app.dispose()
})
