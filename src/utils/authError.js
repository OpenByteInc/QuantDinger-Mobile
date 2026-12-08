const messageKeys = new Map([
  ['invalid credentials', 'auth_errors.invalid_credentials'],
  ['missing username/email or password', 'auth_errors.missing_credentials'],
  ['account is disabled', 'auth_errors.account_disabled'],
  ['user not found or disabled', 'auth_errors.account_disabled'],
  ['account is pending activation', 'auth_errors.account_pending'],
  ['this account was created with email verification code and has no password set. please use email code login or set a password first in your profile settings', 'auth_errors.email_code_login_required'],
  ['registration is disabled', 'auth_errors.registration_disabled'],
  ['user not found and registration is disabled', 'auth_errors.registration_disabled'],
  ['email already registered', 'auth_errors.email_registered'],
  ['username already taken', 'auth_errors.username_taken'],
  ['user not found', 'auth_errors.user_not_found'],
  ['invalid email address', 'login.email_invalid'],
  ['verification code is required', 'login.code_required'],
  ['invalid verification code', 'auth_errors.code_invalid'],
  ['verification code has expired', 'auth_errors.code_expired'],
  ['invalid or already used verification code', 'auth_errors.code_used'],
  ['verification failed', 'login.mfa_failed'],
  ['username must be 3-30 characters', 'login.username_length'],
  ['username must start with letter and contain only letters, numbers, and underscores', 'login.username_pattern'],
  ['password must be at least 8 characters long', 'login.password_min'],
  ['password must contain at least one uppercase letter', 'login.password_upper'],
  ['password must contain at least one lowercase letter', 'login.password_lower'],
  ['password must contain at least one digit', 'login.password_number'],
  ['missing required fields', 'auth_errors.invalid_request'],
  ['no data provided', 'auth_errors.invalid_request'],
  ['failed to create account', 'login.register_fail'],
  ['registration failed', 'login.register_fail'],
  ['login failed', 'login.login_fail'],
  ['failed to reset password', 'login.reset_fail'],
  ['password reset failed', 'login.reset_fail'],
  ['failed to generate verification code', 'login.code_send_fail'],
  ['failed to send verification code', 'login.code_send_fail'],
  ['failed to send email', 'login.code_send_fail'],
  ['email service is not configured', 'auth_errors.email_unavailable'],
  ['email authentication failed', 'auth_errors.email_unavailable'],
  ['too many verification code requests from this ip. try again later', 'auth_errors.rate_limited'],
  ['too many accounts created from this ip. try again later', 'auth_errors.registration_limited'],
  ['unable to verify the registration source. try again later', 'auth_errors.registration_unavailable'],
  ['registration protection is temporarily unavailable. try again later', 'auth_errors.registration_unavailable'],
  ['missing mfa challenge', 'login.mfa_expired'],
  ['mfa challenge expired or invalid', 'login.mfa_expired'],
  ['too many mfa attempts. please login again', 'auth_errors.mfa_attempts'],
  ['mfa is not enabled for this account', 'auth_errors.mfa_not_enabled'],
  ['mfa service unavailable', 'auth_errors.mfa_unavailable'],
  ['missing turnstile token', 'login.turnstile_required'],
  ['missing clearance', 'login.turnstile_required'],
  ['turnstile clearance expired', 'login.turnstile_fail'],
  ['turnstile clearance invalid', 'login.turnstile_fail'],
  ['turnstile verification failed', 'login.turnstile_fail'],
  ['turnstile service unavailable', 'auth_errors.turnstile_unavailable'],
  ['token generation error', 'api_errors.server_error'],
  ['auth errors.password not set', 'auth_errors.email_code_login_required']
])

export const isAuthFeedbackRequest = url =>
  /\/api\/auth\/(?:login|login-code|register|send-code|reset-password|mfa\/verify-login|turnstile-clearance)(?:\?|$)/i.test(String(url || ''))

const fallbackForRequest = url => {
  if (/\/send-code(?:\?|$)/.test(url)) return 'login.code_send_fail'
  if (/\/register(?:\?|$)/.test(url)) return 'login.register_fail'
  if (/\/reset-password(?:\?|$)/.test(url)) return 'login.reset_fail'
  if (/\/mfa\/verify-login(?:\?|$)/.test(url)) return 'login.mfa_failed'
  if (/\/turnstile-clearance(?:\?|$)/.test(url)) return 'login.turnstile_fail'
  return 'login.login_fail'
}

export function authErrorMessage(input, translate, { url = '', status, fallbackKey } = {}) {
  const body = input?.response?.data ?? input
  const raw = typeof body === 'string' ? body : body?.error_code || body?.msg || body?.message || body?.error || input?.backendMessage || ''
  const text = String(raw).trim()
  const lower = text.toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ')
  let end = lower.length
  while (lower[end - 1] === '.' || lower[end - 1] === '!') end--
  const normalized = lower.slice(0, end)
  const key = messageKeys.get(normalized)
  if (key) return translate(key)

  if (/^(?:login|auth_errors|api_errors)\.[\w.]+$/.test(text)) {
    const translated = translate(text)
    if (translated && translated !== text) return translated
  }

  let match = normalized.match(/^invalid verification code\. (\d+) attempts? remaining$/)
  if (match) return translate('auth_errors.code_attempts_remaining', { count: Number(match[1]) })
  match = normalized.match(/^(?:too many failed attempts(?: from this ip)?\. (?:please )?try again|account temporarily locked due to too many failed attempts\. try again) in (\d+) minutes?$/)
  if (match) return translate('auth_errors.retry_minutes', { minutes: Number(match[1]) })
  match = normalized.match(/^please wait (\d+) seconds? before requesting another code$/)
  if (match) return translate('auth_errors.retry_seconds', { seconds: Number(match[1]) })

  if (status === 429) return translate('auth_errors.rate_limited')
  if (status >= 500) return translate('api_errors.server_error')
  if (body?.errors || body?.data?.errors || status === 422) return translate('auth_errors.invalid_request')
  return translate(fallbackKey || fallbackForRequest(url))
}
