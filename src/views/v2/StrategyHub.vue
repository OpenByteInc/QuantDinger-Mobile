<template>
  <div class="strategy-page">
    <section v-if="spotlight" class="spotlight-section">
      <div class="section-heading"><h2>{{ t('home_design.featured') }}</h2><span class="backtest-label">{{ t('home_design.backtestMetrics') }}</span></div>
      <div class="spotlight-card">
        <div class="preference-tabs" role="group" :aria-label="t('home_design.riskPreference')">
          <button v-for="option in preferences" :key="option.value" type="button" :disabled="loading" :aria-pressed="preference === option.value" :class="{ active: preference === option.value }" @click="selectPreference(option.value)">{{ option.label }}</button>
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

    <section ref="catalogue" class="recommendation-section" :aria-busy="loading">
      <div class="section-heading">
        <h2>{{ t('audit.allStrategies') }} <span v-if="total" class="strategy-count">{{ total }}</span></h2>
        <van-loading v-if="loading" size="16" :aria-label="t('common.loading')" />
      </div>
      <div v-if="failed" class="section-error" role="alert">
        <span>{{ t('audit.loadFailed') }}</span>
        <button type="button" @click="loadStrategies(requestedPage)">{{ t('v2.common.retry') }}</button>
      </div>
      <div v-if="loading && !pageItems.length" class="strategy-skeleton" aria-hidden="true"><i v-for="n in 3" :key="n"></i></div>
      <van-empty v-else-if="!failed && !pageItems.length" image-size="48" :description="t('audit.noData')" />
      <div v-else class="recommendation-list">
        <button v-for="(item, index) in pageItems" :key="item.id || index" type="button" class="recommendation-row" @click="openDetail(item)">
          <span class="strategy-identity">
            <AssetLogo v-if="item.market && item.symbol" :asset="item" />
            <strong>{{ itemName(item) }}</strong><small>{{ marketMeta(item) }}</small></span>
          <span class="recommendation-return"><small>{{ t('home_design.return') }}</small><strong :class="valueTone(item.total_return)">{{ formatPercent(item.total_return, true) }}</strong></span>
          <span class="recommendation-risk"><small>{{ t('v2.strategy.drawdown') }}</small><strong class="risk-value">{{ formatDrawdown(item.max_drawdown) }}</strong></span>
          <van-icon name="arrow" />
        </button>
      </div>
      <AppPagination v-if="pageCount > 1" class="strategy-pagination" mode="simple"
        :model-value="page" :page-count="pageCount" :label="t('market.pagination')" :disabled="loading"
        @update:model-value="loadStrategies" />
    </section>
  </div>
</template>
<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import AssetLogo from '@/components/AssetLogo.vue'
import AppPagination from '@/components/AppPagination.vue'
import { marketApi } from '@/api'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { rankStrategies } from '@/utils/strategyDisplay'
import { ASSET_TYPES, buildCreateRouteFromMarketAsset } from '@/utils/marketRoutes'

const { t } = useI18n()
const router = useRouter()
const preference = ref('balanced')
const pageSize = 10
const page = ref(1)
const requestedPage = ref(1)
const pageCount = ref(1)
const total = ref(0)
const catalogue = ref(null)
const items = ref([])
const laterItems = ref([])
const loading = ref(false)
const failed = ref(false)
const preferences = computed(() => [
  { value: 'stable', label: t('v2.strategy.stable') },
  { value: 'balanced', label: t('v2.strategy.balanced') },
  { value: 'active', label: t('v2.strategy.active') }
])
const displayItems = computed(() => rankStrategies(items.value, preference.value))
const spotlight = computed(() => displayItems.value[0] || null)
const pageItems = computed(() => page.value === 1 ? items.value : laterItems.value)
const rankingCaption = computed(() => t('home_design.rank_' + preference.value))

function selectPreference(value) {
  preference.value = value
}

async function fetchPage(page) {
  const result = await marketApi.getIndicators({ page, page_size: pageSize, asset_type: ASSET_TYPES.SCRIPT_TEMPLATE, sort_by: 'score' })
  if (result.code === 0 || !Array.isArray(result.data?.items)) throw new Error()
  return result.data
}

async function loadStrategies(target = 1) {
  if (loading.value) return
  loading.value = true
  failed.value = false
  requestedPage.value = target
  const turning = target !== page.value
  try {
    let data = await fetchPage(target)
    if (target > 1 && !data.items.length) {
      target = requestedPage.value = 1
      data = await fetchPage(target)
    }
    total.value = Number(data.total || data.items.length)
    pageCount.value = Math.max(1, data.total_pages || Math.ceil(total.value / pageSize))
    if (target === 1) items.value = data.items
    else laterItems.value = data.items
    page.value = target
  } catch {
    failed.value = true
  } finally {
    loading.value = false
    if (turning) await nextTick(() => catalogue.value?.scrollIntoView({ block: 'start' }))
  }
}
function itemName(item) { return item?.name || t('v2.strategy.unnamed') }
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
function valueTone(value) { const number = Number(value); return !Number.isFinite(number) || number === 0 ? '' : number > 0 ? 'up' : 'down' }
function openDetail(item) { router.push(`/market/indicator/${item.id}`) }
function startWith(item) { const target = buildCreateRouteFromMarketAsset(item); router.push(target?.query?.source_id ? target : `/market/indicator/${item.id}`) }

onMounted(() => loadStrategies())
defineExpose({ refresh: () => loadStrategies(page.value), loading })
</script>

<style scoped src="./home-dashboard.css"></style>
<style scoped>
.recommendation-section { margin-top: 20px; scroll-margin-top: 56px; }
.strategy-count { margin-inline-start: 4px; color: var(--muted); font-size: 13px; font-weight: 400; }
.strategy-pagination { margin-top: 16px; }
.backtest-label { flex-shrink: 0; font-size: 11px; color: var(--muted); }
.preference-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 0 12px; border-bottom: 1px solid var(--hairline); background: var(--v2-surface-2); }
.preference-tabs button { position: relative; min-height: 44px; padding: 8px 4px; border: 0; background: transparent; color: var(--muted); font-size: 12px; }
.preference-tabs button.active { color: var(--v2-brand-strong); font-weight: 600; }
.preference-tabs button.active::after { content: ''; position: absolute; bottom: -1px; left: 28%; right: 28%; height: 2px; background: var(--v2-brand-strong); border-radius: 2px 2px 0 0; }
.preference-tabs button:focus-visible { outline-offset: -3px !important; }
.ranking-caption { margin: 0 0 10px; font-size: 10px; line-height: 1.5; color: var(--muted); }
.spotlight-card { border: 1px solid var(--hairline); border-radius: 14px; overflow: hidden; background: var(--v2-surface); }
.spotlight-content { padding: 16px; }
.spotlight-title { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0; border: 0; background: transparent; text-align: left; }
.spotlight-title span { min-width: 0; font-family: var(--font-display); font-size: 18px; font-weight: 600; line-height: 1.35; letter-spacing: -.015em; overflow-wrap: anywhere; }
.spotlight-title .van-icon { flex-shrink: 0; color: var(--muted); font-size: 16px; }
.spotlight-meta { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 6px 0 0; font-size: 11px; color: var(--muted); overflow-wrap: anywhere; }
.spotlight-thesis { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin: 0; padding-top: 12px; border-top: 1px solid var(--hairline); font-size: 12px; line-height: 1.6; color: var(--muted); overflow-wrap: anywhere; }
.spotlight-metrics { display: grid; grid-template-columns: 1.25fr 1fr .8fr; align-items: end; gap: 12px; padding: 20px 0 16px; }
.spotlight-metrics span { display: block; font-size: 11px; line-height: 1.5; color: var(--muted); }
.spotlight-metrics strong { display: flex; align-items: baseline; min-height: 34px; margin-top: 6px; font-size: 20px; font-weight: 600; line-height: 34px; font-variant-numeric: tabular-nums; letter-spacing: -.025em; overflow-wrap: anywhere; }
.spotlight-metrics .featured-return strong { font-size: 28px; }
.spotlight-actions { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 12px; margin-top: 16px; }
.strategy-page .primary-action { display: flex; align-items: center; justify-content: center; gap: 12px; min-height: 44px; padding: 8px 12px; border: 0; border-radius: 8px; background: var(--action-color, var(--v2-brand)); color: var(--text-on-action, var(--v2-on-brand)); font-size: 14px; font-weight: 600; }
.report-action { display: flex; justify-content: center; align-items: center; gap: 6px; min-height: 44px; padding: 8px 0; border: 0; background: transparent; color: var(--muted); font-size: 12px; }
.report-action .van-icon { font-size: 12px; }
.performance-note { margin: 8px 0 0; color: var(--muted); font-size: 10px; line-height: 1.5; }
.recommendation-list { border-top: 1px solid var(--hairline); }
.recommendation-row { display: grid; grid-template-columns: minmax(0, 1fr) 74px 58px 10px; align-items: center; gap: 12px; width: 100%; min-height: 84px; padding: 14px 0; border: 0; border-bottom: 1px solid var(--hairline); background: transparent; text-align: left; }
.recommendation-row:hover { background: var(--v2-surface-2); }
.strategy-identity { min-width: 0; }
.strategy-identity strong { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-size: 13px; font-weight: 600; line-height: 1.45; overflow-wrap: anywhere; }
.strategy-identity small { display: block; margin-top: 4px; color: var(--muted); font-size: 10px; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.recommendation-row > .van-icon { align-self: center; color: var(--muted); font-size: 12px; }
.recommendation-return, .recommendation-risk { min-width: 0; text-align: right; }
.recommendation-return small, .recommendation-risk small { display: block; color: var(--muted); font-size: 10px; line-height: 1.4; }
.recommendation-return strong, .recommendation-risk strong { display: block; margin-top: 4px; font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; }
.strategy-skeleton { display: grid; gap: 8px; margin-top: 8px; }
.strategy-skeleton i { height: 80px; border-radius: 8px; background: var(--v2-surface-2); }
.risk-value { color: var(--v2-orange); }
@media (max-width: 360px) {
  .spotlight-content { padding: 12px; }
  .spotlight-metrics { gap: 8px; }
  .spotlight-metrics strong { font-size: 18px; }
  .spotlight-metrics .featured-return strong { font-size: 25px; }
  .recommendation-row { grid-template-columns: minmax(0, 1fr) 62px 48px 8px; gap: 8px; }
  .recommendation-return strong, .recommendation-risk strong { font-size: 13px; }
}
.recommendation-row .strategy-identity:has(.asset-logo) { display:grid; grid-template-columns:34px minmax(0,1fr); align-items:center; gap:2px 9px; text-align:start; }
.strategy-identity .asset-logo { grid-row:span 2; border-radius:50%; }
.strategy-page .section-heading h2 { font-size:19px; }
.recommendation-row .strategy-identity strong { font-size:15px; }
</style>
