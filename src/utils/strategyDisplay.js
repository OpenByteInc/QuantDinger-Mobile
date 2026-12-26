const number = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
export function rankStrategies(items, preference) {
  const score = item => {
    const drawdown = number(item.max_drawdown), returns = number(item.total_return)
    if (preference === 'active') return returns ?? -Infinity
    if (preference === 'balanced') return drawdown == null || returns == null ? -Infinity : returns / Math.max(Math.abs(drawdown), 1)
    return drawdown == null ? -Infinity : -Math.abs(drawdown)
  }
  return [...items].sort((a,b)=>score(b)-score(a))
}
export function strategyCurrency(strategy) {
  const config = strategy?.trading_config
  const explicit = String(strategy?.quote_currency || strategy?.currency || config?.quote_currency || '').trim()
  if (explicit) return explicit.toUpperCase()
  const symbol = String(strategy?.symbol || config?.symbol || '')
  const quote = symbol.match(/\/([^:@\s]+)/)?.[1]
  if (quote) return quote.toUpperCase()
  const market = String(strategy?.market || config?.market || strategy?.market_category || config?.market_category || '').trim().toLowerCase()
  const currency = { usstock: 'USD', astock: 'CNY', cnstock: 'CNY', chinastock: 'CNY', hkstock: 'HKD', hstock: 'HKD' }[market]
  if (currency) return currency
  if (/\.HK$/i.test(symbol)) return 'HKD'
  const exchange = strategy?.exchange_config?.exchange_id || config?.exchange_id || strategy?.exchange_id
  return String(exchange).toLowerCase() === 'alpaca' ? 'USD' : ''
}

export function strategyTotalPnl(strategy) {
  return number(strategy?.total_pnl) ?? number(strategy?.net_pnl) ??
    number(strategy?.performance?.total_pnl) ?? number(strategy?.performance?.net_pnl) ??
    number(strategy?.total_profit) ?? number(strategy?.pnl)
}

export function contractChanged(deployed, current) {
  if (!deployed) return false
  return ['symbol','timeframe','marketType'].some(key=>deployed[key]&&current[key]&&(key==='timeframe'?String(deployed[key])!==String(current[key]):String(deployed[key]).toLowerCase()!==String(current[key]).toLowerCase()))
}
