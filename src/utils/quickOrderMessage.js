export function quickOrderMessage(error, t) {
  const data = error?.response?.data || {}
  const raw = String(data.msg || data.message || error?.backendMessage || error?.message || '')
  const hint = data.error_hint || error?.orderHint || raw
  if (/^quickTrade\.[\w.]+$/.test(hint)) {
    const message = t(hint)
    if (message && message !== hint) return message
  }
  const reason = raw.split(' | debug:', 1)[0]
  if (/(?:^|\D)-4411(?:\D|$)|Please\s+sign\s+TradFi[- ]Perps?\s+agreement/i.test(reason)) {
    return t('quickTrade.errorHints.binanceTradFiAgreement')
  }
  if (/(?:^|\D)-1121(?:\D|$)|\binvalid symbol\b/i.test(reason)) {
    return t('quickTrade.errorHints.symbolUnavailable')
  }
  if (/(\| debug:|WebSocket order rejected|HTTP \d{3}|rateLimits|quickTrade\.|[{}])/i.test(raw)) {
    return t('quickTrade.errorHints.checkOrderStatus')
  }
  return error?.localizedMessage || t('quickTrade.errorHints.checkOrderStatus')
}
