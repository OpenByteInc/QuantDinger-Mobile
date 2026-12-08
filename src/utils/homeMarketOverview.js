const MAJOR_ASSETS = [
  { key: 'bitcoin', symbol: 'BTC', crypto: true, aliases: ['BTC', 'BTCUSD', 'BTCUSDT'] },
  { key: 'ethereum', symbol: 'ETH', crypto: true, aliases: ['ETH', 'ETHUSD', 'ETHUSDT'] },
  { key: 'sp500', symbol: 'S&P 500', aliases: ['GSPC', 'SPX', 'SP500', 'SPX500', '标普500'] },
  { key: 'nasdaq', symbol: 'NASDAQ', aliases: ['IXIC', 'NASDAQ', 'NASDAQCOMPOSITE', '纳斯达克'] }
]

const normalize = value => String(value || '').toUpperCase().replace(/[\s^/&._-]/g, '')
const validPrice = item => Number.isFinite(Number(item?.price)) && Number(item.price) > 0
const matches = (item, asset) => [item?.symbol, item?.name_en, item?.name_cn, item?.name].some(value => asset.aliases.includes(normalize(value)))
const productType = item => String(item?.source_market_type || item?.market_type || 'spot').toLowerCase()

export function selectHomeMarketOverview(indices = [], crypto = [], watchQuotes = []) {
  return MAJOR_ASSETS.map(asset => {
    const primary = (asset.crypto ? crypto : indices).find(item => matches(item, asset) && validPrice(item))
    const candidates = asset.crypto ? watchQuotes.filter(item =>
      String(item?.market).toLowerCase() === 'crypto' &&
      matches(item, asset) && validPrice(item)) : []
    const fallback = candidates.find(item => productType(item) === 'spot') || candidates[0]
    const quote = primary || fallback
    return {
      key: asset.key,
      symbol: asset.symbol,
      price: quote?.price ?? null,
      change: quote?.change_24h ?? quote?.change_percent ?? quote?.changePercent ?? quote?.change ?? null,
      product: primary || !quote ? null : productType(quote),
      source: quote ? (primary ? 'overview' : 'watchlist') : null
    }
  })
}
