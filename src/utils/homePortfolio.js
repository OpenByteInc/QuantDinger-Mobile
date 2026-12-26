import { strategyCurrency, strategyTotalPnl } from './strategyDisplay.js'

const finite = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)

export function homePortfolioGroups(strategies = []) {
  const groups = new Map()
  for (const item of strategies) {
    if (String(item.status).toLowerCase() !== 'running' || String(item.execution_mode || item.trading_config?.execution_mode || 'signal').toLowerCase() !== 'live') continue
    const currency = strategyCurrency(item)
    const key = currency || `unknown:${item.id ?? groups.size}`
    const group = groups.get(key) || { key, currency, count: 0, capital: 0, pnl: 0 }
    const capital = finite(item.initial_capital ?? item.trading_config?.initial_capital)
    const pnl = strategyTotalPnl(item)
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
