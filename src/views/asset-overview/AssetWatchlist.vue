<template>
  <div class="strategy-page">
    <section class="watchlist-section">
      <slot />
      <div v-if="watchlist.length" class="watch-tools">
        <label class="watch-search">
          <van-icon name="search" aria-hidden="true" />
          <input v-model.trim="keyword" type="search" :placeholder="t('watchlist.search_placeholder')" :aria-label="t('watchlist.search_placeholder')" />
        </label>
        <button type="button" @click="openWatchlist">{{ t('v2.strategy.manageWatchlist') }} <van-icon name="arrow" aria-hidden="true" /></button>
      </div>
      <div v-if="watchlistLoading && !watchlistRows.length" class="compact-loading"><van-loading size="18" />{{ t('common.loading') }}</div>
      <div v-else-if="watchlistFailed" class="section-error"><span>{{ t('audit.loadFailed') }}</span><button type="button" @click="loadWatchlist">{{ t('v2.common.retry') }}</button></div>
      <template v-else-if="watchlistRows.length">
        <div class="watchlist-table">
          <div class="watchlist-labels">
            <span>{{ t('v2.strategy.watchlistAsset') }} <span class="watchlist-count">({{ matches.length }})</span></span>
            <span>{{ t('v2.strategy.watchlistPrice') }}</span>
            <span>{{ t('v2.strategy.watchlistChange') }}</span>
          </div>
          <button v-for="item in watchlistRows" :key="watchKey(item)" type="button" class="watchlist-row" @click="openQuote(item)">
            <span class="watch-identity">
              <AssetLogo :asset="item" class="watch-market-icon" />
              <span class="watch-name"><b>{{ displaySymbol(item.symbol) }}</b><small :title="watchDescription(item)">{{ watchDescription(item) }}</small></span>
            </span>
            <span class="watch-price" :class="quoteTone(item.changePercent)">
              <small v-if="Number(item.price) > 0 && watchlistQuoteUnit(item) && watchlistQuoteUnit(item) !== 'points'" class="watch-price-unit" :title="watchlistQuoteUnit(item)">{{ priceUnitLabel(item) }}</small>
              <strong>{{ formatPrice(item.price, item.market, item.symbol) }}</strong>
              <small v-if="item.snapshot_only || item.source === 'yahoo:minute'" class="watch-snapshot">{{ t('brokerAccounts.forthright.depth.snapshot') }}</small>
              <small v-if="Number(item.price) > 0 && watchlistQuoteUnit(item) === 'points'" class="watch-price-unit">{{ priceUnitLabel(item) }}</small>
            </span>
            <strong :class="['watch-change', quoteTone(item.changePercent)]">{{ formatQuoteChange(item.changePercent) }}</strong>
          </button>
        </div>
        <AppPagination v-if="watchlistPageCount > 1" v-model="watchlistPage" class="watchlist-pagination" :page-count="watchlistPageCount" mode="simple" />
      </template>
      <p v-else-if="keyword && watchlist.length" class="compact-loading">{{ t('assetHome.noMatch') }}</p>
      <button v-else type="button" class="watchlist-empty" @click="openWatchlist">
        <van-icon name="star-o" aria-hidden="true" />
        <span>
          <strong>{{ t('v2.strategy.addWatchlist') }}</strong>
          <small>{{ t('v2.strategy.watchlistEmptyDesc') }}</small>
        </span>
        <van-icon name="plus" aria-hidden="true" />
      </button>
    </section>
    <SymbolPicker v-model:show="showWatchlistPicker" :title="t('assetHome.watchlist')" @pick="handleWatchlistPick" @close="loadWatchlist" />
  </div>
</template>
<script setup>
import AppPagination from '@/components/AppPagination.vue'
import AssetLogo from '@/components/AssetLogo.vue'
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { getBaseUrl, indicatorApi, watchlistApi } from '@/api'
import { subscribeChart } from '@/utils/brokerChartStream'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { startWatchlistQuoteStream } from '@/utils/watchlistQuoteStream'
import { formatFuturesPrice } from '@/utils/futuresPricePrecision'
import { currencyPrefix, watchlistQuoteUnit } from '@/utils/watchlistQuoteUnit'
import SymbolPicker from '@/components/SymbolPicker.vue'

const { t, locale } = useI18n()
const router = useRouter()
const watchlistFailed = ref(false)
const watchlist = ref([])
const quotes = ref([])
const watchlistLoading = ref(false)
const watchlistPage = ref(1)
const showWatchlistPicker = ref(false)
const quoteMap = computed(() => {
  const map = {}
  for (const item of quotes.value) {
    map[watchKey(item)] = item
    map[watchAssetKey(item)] = item
  }
  return map
})
const WATCHLIST_PAGE_SIZE = 20
const keyword = ref('')
const matches = computed(() => {
  const query = keyword.value.toLowerCase()
  return query ? watchlist.value.filter(row => [row.symbol, row.name].some(field =>
    String(field || '').toLowerCase().includes(query))) : watchlist.value
})
watch(keyword, () => { watchlistPage.value = 1 })
const watchlistPageCount = computed(() => Math.max(1, Math.ceil(matches.value.length / WATCHLIST_PAGE_SIZE)))
const watchlistRows = computed(() => {
  const start = (watchlistPage.value - 1) * WATCHLIST_PAGE_SIZE
  return matches.value.slice(start, start + WATCHLIST_PAGE_SIZE).map(item => {
    const quote = quoteMap.value[watchKey(item)] || quoteMap.value[watchAssetKey(item)] || {}
    return { ...item, ...quote, name: item.name || quote.name }
  })
})
let stopQuoteStream
let watchlistVersion = 0
function stopQuotes() { watchlistVersion++; stopQuoteStream?.(); stopQuoteStream = null }
onBeforeUnmount(stopQuotes)
watch(watchlistPageCount, count => { if (watchlistPage.value > count) watchlistPage.value = count })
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
        expectedCount: list.length,
        subscribe: (onQuotes, onQuiet) => subscribeChart({
          base: getBaseUrl(),
          ticket: () => indicatorApi.chartStreamTicket({ kind: 'watchlist' }),
          onQuotes,
          onQuiet
        }),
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

function finiteNumber(value) { return value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value) }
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
function openWatchlist() { showWatchlistPicker.value = true }
function openQuote(item) { router.push({ path: '/indicators/chart', query: { market: item.market || 'Crypto', symbol: item.symbol, exchange_id: item.exchange_id || undefined, market_type: item.market_type || undefined } }) }
function handleWatchlistPick(item) { openQuote(item) }

onMounted(loadWatchlist)
defineExpose({ refresh: loadWatchlist })
</script>

<style scoped src="../v2/home-dashboard.css"></style>
<style scoped>
.watch-tools { display:flex; align-items:center; gap:12px; margin:4px 0 16px; }
.watch-tools button {
  display:inline-flex; align-items:center; gap:3px; max-width:40%; padding:0 4px;
  border:0; background:none; color:var(--accent-ink); font-size:14px; min-height:44px;
  white-space:normal; overflow-wrap:anywhere;
}
.watchlist-count { font-variant-numeric:tabular-nums; }
.watchlist-table { padding-inline:4px; }
.watchlist-labels, .watchlist-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(86px, .65fr) 68px; gap: 8px; align-items: center; }
.watchlist-labels { padding: 0 0 9px; border-bottom: 1px solid var(--hairline); font-size: 12px; line-height: 1.4; color: var(--muted); }
.watchlist-labels > span:not(:first-child) { text-align: right; }
.watchlist-row { width: 100%; min-height: 60px; padding: 10px 0; border: 0; background: transparent; text-align: left; }
.watchlist-row + .watchlist-row { border-top: 1px solid var(--hairline); }
@media (hover:hover) {
  .watchlist-row:hover { background:var(--surface-raised); border-radius:var(--control-radius); }
}
.watchlist-row:focus-visible { outline-offset: -2px !important; border-radius: 6px; }
.watch-identity { display: flex; align-items: center; gap: 8px; min-width: 0; }
.watch-market-icon { width: 38px; height: 38px; flex-shrink: 0; }
.watch-name { min-width: 0; }
.watch-name b { display: block; font-size: 14px; line-height: 1.4; font-weight: 600; overflow-wrap: anywhere; }
.watch-name small { display: block; margin-top: 3px; color: var(--muted); font-size: 12px; line-height: 1.4; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.watch-price, .watch-change { font-variant-numeric: tabular-nums; }
.watch-price { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: flex-end; gap: 3px; min-width: 0; text-align: right; font-size: 14px; font-weight: 600; letter-spacing: -.02em; }
.watch-price strong { max-width: 100%; white-space: normal; overflow-wrap: anywhere; font-size: inherit; font-weight: inherit; }
.watch-price-unit { flex-shrink: 0; color: inherit; font-size: 11px; font-weight: 500; letter-spacing: 0; }
.watch-snapshot { flex-basis: 100%; font-size: 10px; font-weight: 400; opacity: .8; }
.watch-change { padding: 0; background: transparent; text-align: right; color: var(--muted); font-size: 14px; font-weight: 600; white-space: normal; overflow-wrap: anywhere; }
.strategy-page .watchlist-empty {
  display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 12px; width: 100%;
  padding: 14px 0; text-align: start; border: 0; border-top: 1px solid var(--hairline); border-radius: 0;
  background: transparent; font: inherit; white-space: normal; overflow-wrap: anywhere;
}
.watchlist-empty .van-icon { color: var(--v2-brand-strong); font-size: 20px; }
.watchlist-empty strong { font-size: 14px; font-weight: 600; }
.watchlist-empty small { display: block; margin-top: 4px; font-size: 12px; line-height: 1.5; color: var(--muted); }
@media (max-width: 360px) {
  .watchlist-labels, .watchlist-row { grid-template-columns: minmax(0, 1fr) 82px 66px; gap: 5px; }
  .watchlist-labels { font-size: 11px; }
  .watch-market-icon { width: 32px; height: 32px; }
  .watch-identity { gap: 6px; }
  .watch-name b, .watch-price { font-size: 13px; }
}
.watch-search { display:flex; align-items:center; gap:8px; min-height:44px; background:var(--v2-surface-2); padding:0 12px; border-radius:var(--control-radius); flex:1; min-width:0; color:var(--v2-muted); }
.watch-search input { border:0; min-width:0; flex:1; padding:0; color:var(--v2-text); font-size:16px; background:none; }
.watch-search:focus-within { outline: 2px solid var(--accent-ink); outline-offset: 1px; }
.watch-search input:focus-visible { outline: none; }
@media (min-width:361px) {
  .watch-name b,.watch-price { font-size:15px; }
}
</style>
