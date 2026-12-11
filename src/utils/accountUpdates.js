import { getBaseUrl } from '@/api'
import { startAccountChangeStream } from './accountChangeStream'

export function startAccountUpdates (options) {
  return startAccountChangeStream({
    ...options,
    url: ({ credentialId, symbol }) => `${getBaseUrl().replace(/\/$/, '')}/api/quick-trade/account-events?${new URLSearchParams({ credential_id: credentialId, symbol: symbol || '' })}`,
    headers: () => {
      const token = localStorage.getItem('token')
      return token ? { Authorization: `Bearer ${token}` } : {}
    }
  })
}
