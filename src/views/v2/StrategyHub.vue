<template>
  <div class="v2-page strategy-page">
    <WorkspaceHeader :title="t('home_design.market')">
      <template #actions>
        <button type="button" class="workspace-header-action" :aria-label="t('home_design.refresh')" :title="t('home_design.refresh')" :disabled="indicesLoading" @click="loadGlobalIndices"><van-loading v-if="indicesLoading" size="20" /><van-icon v-else name="replay" /></button>
      </template>
    </WorkspaceHeader>
    <section class="market-pulse" aria-live="polite" :aria-busy="indicesLoading">
      <div class="market-pulse-meta">
        <p>{{ t('home_design.marketSubtitle') }}</p>
        <small v-if="indicesUpdatedLabel">{{ indicesUpdatedLabel }}</small>
      </div>
      <div v-if="indicesLoading && !marketItems.length" class="market-quotes quote-skeleton" aria-hidden="true"><i v-for="n in 12" :key="n"></i></div>
      <template v-else-if="marketItems.length">
        <ul class="market-quotes" :aria-label="t('home_design.market')">
          <li v-for="item in marketItems" :key="`${item.category || 'index'}:${item.symbol || item.name_en || item.name_cn}`" class="market-quote">
            <span class="market-quote-name" :title="indexName(item)">{{ indexName(item) }}</span>
            <strong class="market-quote-price" :class="valueTone(indexChangeValue(item))"><small v-if="item.category === 'crypto' && Number(item.price) > 0">$</small>{{ formatIndexPrice(item.price) }}</strong>
            <div class="market-quote-move">
              <span :class="valueTone(indexChangeValue(item))">{{ formatIndexChange(item) }}</span>
              <small>{{ t(item.category === 'crypto' ? 'home_design.quote24h' : 'home_design.quoteDay') }}</small>
            </div>
          </li>
        </ul>
      </template>
      <p v-else class="indices-empty">{{ t('v2.strategy.marketDataDelayed') }}</p>
    </section>

    <section class="portfolio-section" :aria-busy="dashboardLoading">
      <div class="section-heading">
        <h2>{{ t('home_design.portfolio') }}</h2>
        <button type="button" @click="router.push('/trading')">{{ t('v2.strategy.myRuntime') }} <van-icon name="arrow" /></button>
      </div>
      <div v-if="dashboardLoading && !portfolioLoaded" class="compact-loading"><van-loading size="18" />{{ t('common.loading') }}</div>
      <div v-else-if="portfolioFailed" class="section-error"><span>{{ t('audit.loadFailed') }}</span><button type="button" @click="loadPortfolio">{{ t('v2.common.retry') }}</button></div>
      <template v-else-if="portfolioGroups.length">
        <p class="portfolio-scope">{{ t('v2.strategy.runningLiveScope', { count: runningLiveCount }) }}</p>
        <div v-for="group in portfolioGroups" :key="group.key" class="portfolio-group">
          <span class="portfolio-currency">{{ group.currency || t('home_design.currencyUnknown') }}</span>
          <div><small>{{ t('v2.strategy.cumulativeReturn') }}</small><strong :class="valueTone(group.return)">{{ formatPortfolioPercent(group.return) }}</strong></div>
          <div><small>{{ t('v2.strategy.livePortfolioEquity') }}</small><strong>{{ formatPortfolioValue(group.equity) }}</strong></div>
        </div>
      </template>
      <div v-else class="portfolio-empty"><van-icon name="chart-trending-o" /><div><strong>{{ t('home_design.portfolioEmpty') }}</strong><p>{{ t('home_design.portfolioEmptyHint') }}</p></div></div>
    </section>

    <section v-if="spotlight" class="spotlight-section">
      <div class="section-heading"><h2>{{ t('home_design.featured') }}</h2><span class="backtest-label">{{ t('home_design.backtestMetrics') }}</span></div>
      <div class="spotlight-card">
        <div class="preference-tabs" role="group" :aria-label="t('home_design.riskPreference')">
          <button v-for="option in preferences" :key="option.value" type="button" :aria-pressed="preference === option.value" :class="{ active: preference === option.value }" @click="selectPreference(option.value)">{{ option.label }}</button>
        </div>
        <div class="spotlight-content">
          <p class="ranking-caption">{{ rankingCaption }}</p>
          <button class="spotlight-title" type="button" @click="openDetail(spotlight)"><span>{{ itemName(spotlight) }}</span><van-icon name="arrow" /></button>
          <p class="spotlight-meta">{{ marketMeta(spotlight) }}<span v-if="spotlight.sample_size > 0">{{ t('home_design.samples', { count: spotlight.sample_size }) }}</span></p>
          <div class="spotlight-metrics">
            <div class="featured-return"><span>{{ t('home_design.return') }}</span><strong :class="valueTone(spotlight.total_return)">{{ formatPercent(spotlight.total_return, true) }}</strong></div>
            <div><span>{{ t('v2.strategy.drawdown') }}</span><strong class="risk-value">{{ formatDrawdown(spotlight.max_drawdown) }}</strong></div>
            <div><span>{{ t('v2.strategy.sharpeRatio') }}</span><strong>{{ sharpeRatio(spotlight) }}</strong></div>
          </div>
          <p v-if="spotlight.description" class="spotlight-thesis">{{ spotlight.description }}</p>
          <div class="spotlight-actions"><button class="primary-action" type="button" @click="startWith(spotlight)">{{ t('v2.strategy.exploreStrategy') }} <van-icon name="arrow" /></button><button class="report-action" type="button" @click="openDetail(spotlight)">{{ t('v2.strategy.fullReport') }} <van-icon name="arrow" /></button></div>
        </div>
      </div>
      <p class="performance-note">{{ t('v2.strategy.performanceNotice') }}</p>
    </section>

    <section v-if="topStrategies.length || !spotlight" class="recommendation-section">
      <div class="section-heading"><h2>{{ t('home_design.moreStrategies') }}</h2><button type="button" @click="openAll">{{ t('v2.strategy.viewMore') }} <van-icon name="arrow" /></button></div>
      <div v-if="loading && !topStrategies.length" class="strategy-skeleton" aria-hidden="true"><i v-for="n in 3" :key="n"></i></div>
      <div v-else-if="failed && !topStrategies.length" class="section-error"><span>{{ t('audit.loadFailed') }}</span><button type="button" @click="loadStrategies">{{ t('v2.common.retry') }}</button></div>
      <van-empty v-else-if="!topStrategies.length" image-size="48" :description="t('audit.noData')" />
      <div v-else class="recommendation-list">
        <button v-for="(item, index) in topStrategies" :key="item.id || index" type="button" class="recommendation-row" @click="openDetail(item)">
          <span class="strategy-identity"><strong>{{ itemName(item) }}</strong><small>{{ marketMeta(item) }}</small></span>
          <span class="recommendation-return"><small>{{ t('home_design.return') }}</small><strong :class="valueTone(item.total_return)">{{ formatPercent(item.total_return, true) }}</strong></span>
          <span class="recommendation-risk"><small>{{ t('v2.strategy.drawdown') }}</small><strong class="risk-value">{{ formatDrawdown(item.max_drawdown) }}</strong></span>
          <van-icon name="arrow" />
        </button>
      </div>
    </section>

    <section class="watchlist-section">
      <div class="section-heading"><h2>{{ t('v2.strategy.watchlistTitle') }}<span v-if="watchlist.length" class="watchlist-count">{{ watchlist.length }}</span></h2><button type="button" @click="openWatchlist">{{ t('v2.strategy.manageWatchlist') }} <van-icon name="arrow" /></button></div>
      <div v-if="watchlistLoading && !watchlistRows.length" class="compact-loading"><van-loading size="18" />{{ t('common.loading') }}</div>
      <div v-else-if="watchlistFailed" class="section-error"><span>{{ t('audit.loadFailed') }}</span><button type="button" @click="loadWatchlist">{{ t('v2.common.retry') }}</button></div>
      <template v-else-if="watchlistRows.length">
        <div class="watchlist-table">
          <div class="watchlist-labels" aria-hidden="true"><span>{{ t('v2.strategy.watchlistAsset') }}</span><span>{{ t('v2.strategy.watchlistPrice') }}</span><span>{{ t('v2.strategy.watchlistChange') }}</span></div>
          <button v-for="item in watchlistRows" :key="watchKey(item)" type="button" class="watchlist-row" @click="openQuote(item)">
            <span class="watch-identity">
              <AssetLogo :asset="item" class="watch-market-icon" />
              <span class="watch-name"><b>{{ displaySymbol(item.symbol) }}</b><small :title="watchDescription(item)">{{ watchDescription(item) }}</small></span>
            </span>
            <span class="watch-price">
              <small v-if="Number(item.price) > 0 && watchlistQuoteUnit(item) && watchlistQuoteUnit(item) !== 'points'" class="watch-price-unit" :title="watchlistQuoteUnit(item)">{{ priceUnitLabel(item) }}</small>
              <strong>{{ formatPrice(item.price, item.market, item.symbol) }}</strong>
              <small v-if="Number(item.price) > 0 && watchlistQuoteUnit(item) === 'points'" class="watch-price-unit">{{ priceUnitLabel(item) }}</small>
            </span>
            <strong :class="['watch-change', quoteTone(item.changePercent)]">{{ formatQuoteChange(item.changePercent) }}</strong>
          </button>
        </div>
        <AppPagination v-if="watchlistPageCount > 1" v-model="watchlistPage" class="watchlist-pagination" :page-count="watchlistPageCount" mode="simple" />
      </template>
      <div v-else class="watchlist-empty"><van-icon name="star-o" /><div><strong>{{ t('v2.strategy.watchlistEmpty') }}</strong><small>{{ t('v2.strategy.watchlistEmptyDesc') }}</small></div><button type="button" @click="openWatchlist">{{ t('v2.strategy.addWatchlist') }}</button></div>
    </section>
    <SymbolPicker v-model:show="showWatchlistPicker" :title="t('v2.strategy.watchlistTitle')" @pick="handleWatchlistPick" @close="loadWatchlist" />
  </div>
</template>
<script setup>
import WorkspaceHeader from '@/components/WorkspaceHeader.vue'
import AppPagination from '@/components/AppPagination.vue'
import AssetLogo from '@/components/AssetLogo.vue'
import { computed, onActivated, onDeactivated, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { getBaseUrl, globalMarketApi, marketApi, strategyApi, watchlistApi } from '@/api'
import { startWatchlistQuoteStream } from '@/utils/watchlistQuoteStream'
import { homePortfolioGroups } from '@/utils/homePortfolio'
import { rankStrategies } from '@/utils/strategyDisplay'
import { formatFuturesPrice } from '@/utils/futuresPricePrecision'
import { currencyPrefix, watchlistQuoteUnit } from '@/utils/watchlistQuoteUnit'
import { ASSET_TYPES, buildCreateRouteFromMarketAsset } from '@/utils/marketRoutes'
import SymbolPicker from '@/components/SymbolPicker.vue'

defineOptions({ name: 'StrategyHubV2' })
const { t, locale } = useI18n()
const router = useRouter()
const preference = ref('balanced')
const items = ref([])
const loading = ref(false)
const failed = ref(false)
const portfolioStrategies = ref([])
const portfolioLoaded = ref(false)
const dashboardLoading = ref(false)
const portfolioFailed = ref(false)
const watchlistFailed = ref(false)
const globalIndices = ref([])
const globalCrypto = ref([])
const indicesLoading = ref(false)
const indicesUpdatedAt = ref('')
const watchlist = ref([])
const quotes = ref([])
const watchlistLoading = ref(false)
const watchlistPage = ref(1)
const showWatchlistPicker = ref(false)
const marketItems = computed(() => Array.from(
  { length: Math.max(globalIndices.value.length, globalCrypto.value.length) },
  (_, index) => [globalIndices.value[index], globalCrypto.value[index] && { ...globalCrypto.value[index], category: 'crypto' }].filter(Boolean)
).flat())

const preferences = computed(() => [
  { value: 'stable', label: t('v2.strategy.stable') },
  { value: 'balanced', label: t('v2.strategy.balanced') },
  { value: 'active', label: t('v2.strategy.active') }
])
const displayItems = computed(() => rankStrategies(items.value, preference.value))
const spotlight = computed(() => displayItems.value[0] || null)
const topStrategies = computed(() => displayItems.value.slice(1, 4))
const portfolioGroups = computed(() => homePortfolioGroups(portfolioStrategies.value))
const runningLiveCount = computed(() => portfolioGroups.value.reduce((sum, group) => sum + group.count, 0))
const rankingCaption = computed(() => t('home_design.rank_' + preference.value))
const quoteMap = computed(() => {
  const map = {}
  for (const item of quotes.value) {
    map[watchKey(item)] = item
    map[watchAssetKey(item)] = item
  }
  return map
})
const WATCHLIST_PAGE_SIZE = 20
const watchlistPageCount = computed(() => Math.max(1, Math.ceil(watchlist.value.length / WATCHLIST_PAGE_SIZE)))
const watchlistRows = computed(() => {
  const start = (watchlistPage.value - 1) * WATCHLIST_PAGE_SIZE
  return watchlist.value.slice(start, start + WATCHLIST_PAGE_SIZE).map(item => {
    const quote = quoteMap.value[watchKey(item)] || quoteMap.value[watchAssetKey(item)] || {}
    return { ...item, ...quote, name: item.name || quote.name }
  })
})
const indicesUpdatedLabel = computed(() => {
  if (!indicesUpdatedAt.value) return ''
  const date = new Date(indicesUpdatedAt.value)
  if (Number.isNaN(date.getTime())) return ''
  return t('v2.strategy.indexUpdated', { time: new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }).format(date) })
})

onActivated(loadData)
let stopQuoteStream
let watchlistVersion = 0
function stopQuotes() { watchlistVersion++; stopQuoteStream?.(); stopQuoteStream = null }
onDeactivated(stopQuotes)
onBeforeUnmount(stopQuotes)
watch(watchlistPageCount, count => { if (watchlistPage.value > count) watchlistPage.value = count })

function selectPreference(value) { preference.value = value }
function loadData() {
  restoreHomeCache()
  void loadStrategies()
  void loadPortfolio()
  void loadWatchlist()
  void loadGlobalIndices()
}
async function loadStrategies() {
  loading.value = true
  failed.value = false
  try {
    const result = await marketApi.getIndicators({ page: 1, page_size: 12, asset_type: ASSET_TYPES.SCRIPT_TEMPLATE, sort_by: 'score' })
    items.value = result.data?.items || []
    saveHomeCache()
  } catch { failed.value = true } finally { loading.value = false }
}
async function loadPortfolio() {
  dashboardLoading.value = true
  portfolioFailed.value = false
  try {
    portfolioStrategies.value = (await strategyApi.getList()).data || []
    portfolioLoaded.value = true
    saveHomeCache()
  } catch { portfolioFailed.value = true } finally { dashboardLoading.value = false }
}
async function loadGlobalIndices() {
  const cached = readSession('qd-mobile-global-markets') || readSession('qd-mobile-global-indices')
  if (cached?.indices?.length) {
    globalIndices.value = cached.indices
    globalCrypto.value = cached.crypto || []
    indicesUpdatedAt.value = cached.timestamp || cached.cachedAt
  }
  indicesLoading.value = true
  try {
    const data = (await globalMarketApi.getOverview()).data || {}
    globalIndices.value = (data.indices || []).slice(0, 6)
    globalCrypto.value = (data.crypto || []).filter(item => Number(item?.price) > 0).slice(0, 6)
    indicesUpdatedAt.value = data.timestamp || new Date().toISOString()
    writeSession('qd-mobile-global-markets', { indices: globalIndices.value, crypto: globalCrypto.value, timestamp: indicesUpdatedAt.value, cachedAt: new Date().toISOString() })
  } catch {} finally { indicesLoading.value = false }
}
async function loadWatchlist() {
  stopQuotes()
  const version = watchlistVersion
  watchlistLoading.value = true
  watchlistFailed.value = false
  try {
    const list = (await watchlistApi.getList()).data || []
    if (version !== watchlistVersion) return
    watchlist.value = list
    if (watchlist.value.length) {
      stopQuoteStream = startWatchlistQuoteStream({
        initialRows: quotes.value.filter(quote => list.some(item => String(item.asset_id) === String(quote.asset_id))),
        url: () => `${getBaseUrl().replace(/\/$/, '')}/api/market/watchlist/stream`,
        headers: () => { const token = localStorage.getItem('token'); return token ? { Authorization: `Bearer ${token}` } : {} },
        snapshot: async () => (await watchlistApi.getPrices()).data || [],
        onQuotes: rows => { if (version === watchlistVersion && rows.length) quotes.value = rows }
      })
    } else quotes.value = []
  } catch {
    if (version !== watchlistVersion) return
    watchlistFailed.value = true
    watchlist.value = []
    quotes.value = []
  } finally { if (version === watchlistVersion) watchlistLoading.value = false }
}

function readSession(key) { try { return JSON.parse(sessionStorage.getItem(key) || 'null') } catch { return null } }
function writeSession(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)) } catch {} }
function restoreHomeCache() {
  const cached = readSession('qd-mobile-home-v2')
  if (!cached) return
  if (!items.value.length && Array.isArray(cached.items)) items.value = cached.items
  if (!portfolioStrategies.value.length && Array.isArray(cached.portfolioStrategies)) {
    portfolioStrategies.value = cached.portfolioStrategies
    portfolioLoaded.value = true
  }
}
function saveHomeCache() { writeSession('qd-mobile-home-v2', { items: items.value, portfolioStrategies: portfolioStrategies.value, cachedAt: Date.now() }) }
function itemName(item) { return item?.name || t('v2.strategy.unnamed') }
function indexName(item) { return item?.category === 'crypto' ? (item?.name || item?.symbol) : locale.value.startsWith('zh') ? (item?.name_cn || item?.name_en || item?.symbol) : (item?.name_en || item?.name_cn || item?.symbol) }
function formatIndexPrice(value) { const number = finiteNumber(value); return number != null && number > 0 ? new Intl.NumberFormat(locale.value, { maximumFractionDigits: number >= 1000 ? 0 : 2 }).format(number) : '—' }
function indexChangeValue(item) { return finiteNumber(item?.change_24h ?? item?.change_percent ?? item?.changePercent ?? item?.change) }
function formatIndexChange(item) { const value = indexChangeValue(item); return value == null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(2)}%` }
function marketMeta(item) {
  const contract = item?.marketplace_contract || item?.strategy_contract || {}
  const instrument = (Array.isArray(contract.instruments) && contract.instruments[0]) || (Array.isArray(item?.instruments) && item.instruments[0]) || {}
  const market = item?.market || item?.asset_market || contract.market || item?.market_type || contract.market_type || instrument.market || instrument.market_type
  const exchange = item?.exchange_name || item?.exchange_id || contract.exchange_name || contract.exchange_id || instrument.exchange_name || instrument.exchange_id
  const bound = Array.isArray(contract.bound_instruments) ? contract.bound_instruments : []
  const tested = Array.isArray(item?.tested_instruments) ? item.tested_instruments : []
  const symbol = bound[0] || tested[0] || instrument.symbol || item?.symbol
  const timeframe = contract.execution_frequency || contract.primary_frequency || item?.execution_frequency
  return [typeof symbol === 'string' ? symbol : '', timeframe, !symbol ? market : '', exchange].filter(Boolean).join(' · ') || t('v2.strategy.marketUnknown')
}
function formatRatio(value) { const number = finiteNumber(value); return number == null ? '—' : number.toFixed(2) }
function finiteNumber(value) { return value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value) }
function sharpeRatio(item) { return formatRatio(item?.sharpe ?? item?.sharpe_ratio) }
function formatDrawdown(value) { return value == null || value === '' ? '—' : formatPercent(Math.abs(Number(value))) }
function formatPercent(value, signed = false) {
  if (value === null || value === undefined || value === '') return '—'
  const number = Number(value)
  if (!Number.isFinite(number)) return '—'
  return `${signed && number > 0 ? '+' : ''}${number.toFixed(1)}%`
}
function formatPortfolioPercent(value) {
  const number = finiteNumber(value)
  if (number == null) return '—'
  const normalized = Object.is(number, -0) ? 0 : number
  return `${normalized > 0 ? '+' : ''}${normalized.toFixed(Math.abs(normalized) < 1 ? 2 : 1)}%`
}
function formatPortfolioValue(value) { return value == null ? '—' : new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }).format(value) }
function valueTone(value) { const number = Number(value); return !Number.isFinite(number) || number === 0 ? '' : number > 0 ? 'up' : 'down' }
function watchKey(item) { return [item?.market, item?.exchange_id, item?.market_type, item?.instrument_id, item?.symbol].map(value => String(value || '').toLowerCase()).join('|') }
function watchAssetKey(item) { return [item?.market, item?.symbol].map(value => String(value || '').toLowerCase()).join('|') }
function displaySymbol(symbol) { return String(symbol || '—').replace(/[-_](spot|swap)$/i, '') }
function watchDescription(item) {
  const name = String(item.name || '').trim()
  const symbol = displaySymbol(item.symbol)
  return [name && name.toLowerCase() !== symbol.toLowerCase() ? name : '', watchMarketLabel(item)].filter(Boolean).join(' · ')
}
function watchMarketLabel(item) {
  const rawMarket = String(item?.market || '')
  const marketLabels = { Crypto: 'watchlist.market_crypto', USStock: 'watchlist.market_usstock', ChinaStock: 'watchlist.market_chinastock', CNStock: 'watchlist.market_chinastock', AStock: 'watchlist.market_chinastock', HKStock: 'watchlist.market_hkstock', HStock: 'watchlist.market_hkstock', Forex: 'watchlist.market_forex', Futures: 'watchlist.market_futures', MOEX: 'watchlist.market_moex' }
  const market = marketLabels[rawMarket] ? t(marketLabels[rawMarket]) : rawMarket
  const context = rawMarket === 'Crypto' ? [item?.exchange_id, item?.market_type] : [item?.exchange_id]
  return [market, ...context].filter(Boolean).join(' · ') || t('v2.strategy.marketUnknown')
}
function formatPrice(value, market, symbol) {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return '—'
  const futuresPrice = formatFuturesPrice(value, market, symbol, locale.value)
  if (futuresPrice !== null) return futuresPrice
  const decimals = number >= 1000 ? 2 : number >= 1 ? 4 : 6
  return new Intl.NumberFormat(locale.value, { maximumFractionDigits: decimals }).format(number)
}
function priceUnitLabel(item) {
  const unit = watchlistQuoteUnit(item)
  return unit === 'points' ? t('home_design.pricePoints') : currencyPrefix(unit)
}
function formatQuoteChange(value) { const number = finiteNumber(value); return number != null ? `${number > 0 ? '+' : ''}${number.toFixed(2)}%` : '—' }
function quoteTone(value) { const number = Number(value); return !Number.isFinite(number) || number === 0 ? '' : number > 0 ? 'up' : 'down' }
function openAll() { router.push('/market/all?asset_type=script_template') }
function openDetail(item) { router.push(`/market/indicator/${item.id}`) }
function openWatchlist() { showWatchlistPicker.value = true }
function openQuote(item) { router.push({ path: '/indicators/chart', query: { market: item.market || 'Crypto', symbol: item.symbol, exchange_id: item.exchange_id || undefined, market_type: item.market_type || undefined } }) }
function handleWatchlistPick(item) { openQuote(item) }
function startWith(item) { const target = buildCreateRouteFromMarketAsset(item); router.push(target?.query?.source_id ? target : `/market/indicator/${item.id}`) }
</script>

<style scoped src="./home-dashboard.css"></style>
