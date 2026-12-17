const finite = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
const firstFinite = (...values) => values.map(finite).find(value => value != null) ?? null

export function homePortfolioGroups(strategies = []) {
  const groups = new Map()
  for (const item of strategies) {
    if (String(item.status).toLowerCase() !== 'running' || String(item.execution_mode || item.trading_config?.execution_mode || 'signal').toLowerCase() !== 'live') continue
    const currency = portfolioCurrency(item)
    const key = currency || `unknown:${item.id ?? groups.size}`
    const group = groups.get(key) || { key, currency, count: 0, capital: 0, pnl: 0, members: [] }
    const capital = finite(item.initial_capital ?? item.trading_config?.initial_capital)
    const pnl = firstFinite(item.total_pnl, item.net_pnl, item.performance?.total_pnl, item.performance?.net_pnl)
    group.members.push(JSON.stringify([item.id, item.created_at, capital]))
    group.count += 1
    group.capital = group.capital == null || capital == null ? null : group.capital + capital
    group.pnl = group.pnl == null || pnl == null ? null : group.pnl + pnl
    groups.set(key, group)
  }
  return [...groups.values()].map(group => ({ ...group,
    equity: group.capital == null || group.pnl == null ? null : group.capital + group.pnl,
    return: group.capital > 0 && group.pnl != null ? group.pnl / group.capital * 100 : null
  }))
}

function portfolioCurrency(item) {
  const explicit = item.quote_currency || item.currency || item.trading_config?.quote_currency
  if (explicit) return String(explicit).trim().toUpperCase()
  const symbol = String(item.symbol || item.trading_config?.symbol || '')
  const quote = symbol.match(/\/([^:@\s]+)/)?.[1]
  if (quote) return quote.toUpperCase()
  const market = String(item.market || item.trading_config?.market || '').toLowerCase()
  return { usstock: 'USD', astock: 'CNY', chinastock: 'CNY', hkstock: 'HKD', hstock: 'HKD' }[market] || ''
}

export function recordRunTrends(previous, groups, at) {
  const next = new Map()
  for (const group of groups) {
    if (!group.currency || !Number.isFinite(group.pnl)) continue
    const signature = JSON.stringify([...group.members].sort((a, b) => a.localeCompare(b)))
    const prior = previous.get(group.key)
    const last = prior?.points.at(-1)?.[0]
    const sameWindow = prior?.signature === signature && at >= last && at - last < 120
    const points = sameWindow ? prior.points.slice(-119) : []
    if (last === at) points.pop()
    points.push([at, group.pnl])
    next.set(group.key, { signature, points })
  }
  return next
}
