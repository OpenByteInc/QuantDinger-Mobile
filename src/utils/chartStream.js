const DURATIONS = { '1m':60000, '3m':180000, '5m':300000, '15m':900000, '30m':1800000, '1H':3600000, '2H':7200000, '4H':14400000, '6H':21600000, '8H':28800000, '12H':43200000, '1D':86400000, '1W':604800000 }

export const CHART_EXCHANGES = ['binance', 'gate', 'okx', 'bybit', 'bitget', 'htx']

export function cryptoSource(item, previous) {
  const venues = [item.exchange_id, previous.exchangeId].map(value => String(value || '').toLowerCase())
  const exchangeId = venues.find(value => CHART_EXCHANGES.includes(value)) || 'binance'
  const marketType = [item.market_type, previous.marketType].find(value => ['swap', 'spot'].includes(value)) || 'swap'
  return { exchangeId, marketType }
}

export function chartTimeframe(value) {
  const period = String(value ?? '').trim()
  return period.replace(/^(\d+)[hdw]$/, match => match.toUpperCase()) || '1H'
}

export function mergeStreamBar(candles, bar, timeframe) {
  if (!candles.length || !['timestamp','open','high','low','close','volume'].every(key => Number.isFinite(bar[key])) || bar.volume < 0) return 'ignored'
  const last = candles.at(-1)
  if (bar.timestamp < last.timestamp) return 'ignored'
  if (bar.timestamp === last.timestamp) {
    candles[candles.length - 1] = { ...last, ...bar }
    return 'updated'
  }
  const duration = DURATIONS[timeframe]
  if (!duration || bar.timestamp - last.timestamp > duration) return 'gap'
  candles.push({ ...bar })
  return 'appended'
}

export function streamIsFresh(lastTick, now = Date.now()) {
  return lastTick > 0 && now - lastTick < 15000
}

export function reconcileChartSnapshot(snapshot, liveCandles, latestBar) {
  const rows = new Map(snapshot.map(bar => [bar.timestamp, bar]))
  const tail = snapshot.at(-1)?.timestamp || 0
  for (const bar of liveCandles || []) {
    if (bar.timestamp > tail) rows.set(bar.timestamp, { ...bar })
  }
  if (latestBar && ['timestamp','open','high','low','close','volume'].every(key => Number.isFinite(latestBar[key])) && latestBar.volume >= 0) {
    rows.set(latestBar.timestamp, { ...latestBar })
  }
  return [...rows.values()].sort((a, b) => a.timestamp - b.timestamp)
}
