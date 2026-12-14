import { formatFuturesPrice } from './futuresPricePrecision.js'

export function accountNumber(value, digits = 6, locale = 'en-US') {
  if (value == null || String(value).trim() === '' || !Number.isFinite(Number(value))) return '—'
  const n = Number(value)
  const options = digits >= 6 && n !== 0 && Math.abs(n) < 10 ** -digits
    ? { maximumSignificantDigits: 8 }
    : { maximumFractionDigits: digits }
  return n.toLocaleString(locale, options)
}

export function accountMoney(value, currency, locale = 'en-US') {
  const amount = accountNumber(value, 6, locale)
  return currency && amount !== '—' ? `${amount} ${currency}` : '—'
}

export function canCancelAccountOrder(order) {
  return Boolean(order?.id) && ['new','accepted','pending_new','partially_filled','accepted_for_bidding','submitted','working'].includes(String(order.status).toLowerCase())
}

export function snapshotIssue(data) {
  const warnings = Array.isArray(data?.warnings) ? data.warnings.filter(Boolean) : []
  return [...new Set([data?.error, ...warnings].filter(Boolean))].map(String)
}

export function accountPrice(value, locale = 'en-US', market = '', symbol = '') {
  if (!(Number(value) > 0)) return '—'
  return formatFuturesPrice(value, market, symbol, locale) ?? accountNumber(value, 6, locale)
}
