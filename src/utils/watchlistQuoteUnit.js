export function watchlistQuoteUnit(asset = {}) {
  const market = String(asset.market || '').toLowerCase()
  const symbol = String(asset.symbol || '').trim().toUpperCase().replace(/^[A-Z]+:/, '').split('@')[0]
  const metadata = asset.product_meta || {}
  const unit = asset.quote_unit || metadata.quote_unit
  if (unit === 'index_points') return 'points'
  if (market === 'futures' && /^(MES|MNQ)(?:[FGHJKMNQUVXZ]\d{1,4}(?:\.CME)?|=F)?$/.test(symbol)) return 'points'

  const quoteCurrency = String(asset.quote_currency || metadata.quote_currency || '').trim().toUpperCase()
  if (quoteCurrency) return quoteCurrency
  if (['crypto', 'forex'].includes(market)) {
    const pair = symbol.replace(/[-_](SPOT|SWAP)$/, '').match(/^[A-Z0-9]+[/_-]([A-Z0-9]+)(?::[A-Z0-9]+)?$/)
    if (pair) return pair[1]
    if (market === 'forex' && /^[A-Z]{6}$/.test(symbol)) return symbol.slice(3)
  }
  const currency = String(asset.currency || '').trim().toUpperCase()
  if (currency) return currency
  if (market === 'futures' && /^6[ABCEJNS](?:[FGHJKMNQUVXZ]\d{1,4}(?:\.CME)?|=F)?$/.test(symbol)) return 'USD'
  return { usstock: 'USD', hkstock: 'HKD', hstock: 'HKD', cnstock: 'CNY', chinastock: 'CNY', astock: 'CNY', moex: 'RUB' }[market] || ''
}

export function currencyPrefix(unit) {
  return { USD: '$', USDT: '$', HKD: 'HK$', CNY: '¥', RMB: '¥', EUR: '€', GBP: '£', JPY: 'JP¥', KRW: '₩', RUB: '₽', AUD: 'A$', CAD: 'C$' }[unit] || unit
}
