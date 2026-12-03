const numberOrNull = value => {
  if (value == null || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export const normalizeStrategyTrade = (raw = {}) => ({
  ...raw,
  side: raw.side || raw.type || '',
  quantity: numberOrNull(raw.quantity ?? raw.qty ?? raw.amount),
  trade_price: numberOrNull(raw.trade_price ?? raw.price ?? raw.entry_price),
  pnl: numberOrNull(raw.net_pnl ?? raw.profit ?? raw.pnl),
  value: numberOrNull(raw.value ?? raw.notional_value),
  commission: numberOrNull(raw.total_commission ?? raw.commission),
  ...(Array.isArray(raw.children) ? { children: raw.children.map(normalizeStrategyTrade) } : {})
})

export const strategyExecutions = rows => rows.flatMap(row =>
  Array.isArray(row.children) && row.children.length ? row.children : [row]
)
