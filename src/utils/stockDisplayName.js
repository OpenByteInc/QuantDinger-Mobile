import { stockSymbolsMatch } from './stockRecords.js'

export function findStockDisplayName(items, market, symbol) {
  if (!['usstock', 'hkstock', 'cnstock'].includes(String(market).toLowerCase())) return ''
  for (const item of items) {
    if (!item || (item.market && String(item.market).toLowerCase() !== String(market).toLowerCase())) continue
    if (!stockSymbolsMatch(item.symbol, symbol, market)) continue
    const name = String(item.name || '').trim()
    if (name && !stockSymbolsMatch(name, symbol, market)) return name
  }
  return ''
}
