import http from '@/api'
import { PUBLIC_WEB_BASE_URL } from '@/config'

export function shareLink (token) {
  return PUBLIC_WEB_BASE_URL + '/run/share/' + encodeURIComponent(token)
}

export async function callRun (url, method = 'get', data) {
  const result = await http({ url: '/api/' + url, method, data })
  if (!result || result.code !== 1) throw new Error('requestFailed')
  return result.data
}

export function isForthrightPaper (a) {
  return a.exchange_id === 'forthright' && a.environment === 'sandbox' &&
    String(a.gateway || '').replace(/\/$/, '') === 'https://test-openapi-gw.techfx88.com'
}

export async function paperAccounts () {
  try {
    const data = await callRun('credentials/list')
    const items = Array.isArray(data) ? data : data?.items
    if (!Array.isArray(items)) return null
    return items.filter(a => {
      if (!Number.isSafeInteger(Number(a.id)) || Number(a.id) <= 0) return false
      if (a.exchange_id === 'alpaca') return a.environment === 'demo'
      return isForthrightPaper(a)
    }).map(a => a.exchange_id + ':' + Number(a.id))
  } catch {
    return null
  }
}

export function isPaperRun (strategy, accountIds) {
  const exchange = strategy?.exchange_config || {}
  const config = strategy?.trading_config || {}
  if (String(strategy?.execution_mode || config.execution_mode).toLowerCase() !== 'live') return false
  const broker = String(exchange.exchange_id || config.exchange_id || strategy?.exchange_id || '').toLowerCase()
  if (!['alpaca', 'forthright'].includes(broker)) return false
  // Do not count a broker account as live before its environment is known.
  if (!accountIds) return null
  return accountIds.includes(broker + ':' + Number(exchange.credential_id || config.credential_id || strategy?.credential_id))
}
