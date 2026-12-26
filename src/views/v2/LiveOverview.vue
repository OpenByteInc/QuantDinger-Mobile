<template>
  <div class="v2-page live-page">
    <WorkspaceHeader :title="t('v2.nav.live')">
      <template #actions>
        <span v-if="section === 'mine' && refreshedAt && !degraded && !checkingAccounts" class="system-status last-sync" role="status" :title="t('v2.live.systemHealthy')">
          <i aria-hidden="true"></i>{{ refreshedLabel }}
        </span>
        <button type="button" class="workspace-header-action primary" :aria-label="t('v2.common.createStrategy')" :title="t('v2.common.createStrategy')" @click="router.push('/trading/create')"><van-icon name="plus" /></button>
        <button type="button" class="workspace-header-action" :aria-label="t('audit.refresh')" :title="t('audit.refresh')" :disabled="refreshing" @click="refreshSection"><van-icon name="replay" :class="{ spinning: refreshing }" /></button>
      </template>
    </WorkspaceHeader>
    <nav class="run-tabs" :aria-label="t('v2.nav.live')">
      <button v-for="tab in sections" :key="tab.key" type="button" :aria-pressed="section === tab.key" @click="selectSection(tab.key)">{{ t(tab.label) }}</button>
    </nav>
    <StrategyHub v-if="section === 'discover'" ref="discovery" />
    <template v-else>
      <div v-if="degraded || (section === 'runs' && refreshedAt)" :class="['system-state', { warning: degraded }]">
        <van-loading v-if="checkingAccounts && !failed" size="14">{{ t('common.loading') }}</van-loading>
        <span v-else class="system-status" role="status"><i aria-hidden="true"></i>{{ t(degraded ? 'v2.live.systemDegraded' : 'v2.live.systemHealthy') }}</span>
        <small>{{ refreshedLabel }}</small>
      </div>

      <RunSummary v-if="section === 'runs'" :strategies="summaryStrategies" />
      <section class="strategy-section">
        <div class="run-toolbar" :class="{ 'mine-toolbar': section === 'mine' }">
          <h2 v-if="statusFilter === 'all'">{{ t('v2.live.strategyCount', filteredStrategies.length) }}</h2>
          <h2 v-else>{{ sectionTitle }} <small>{{ filteredStrategies.length }}</small></h2>
          <button v-if="section === 'mine'" type="button" class="search-toggle" aria-controls="run-filters"
            :aria-label="t('v2.live.searchPlaceholder')" @click="focusSearch">
            <van-icon name="search" />
          </button>
          <button type="button" class="mode-toggle" aria-controls="run-filters" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
            {{ modeFilters.find(m => m.key === executionMode)?.label }}
            <van-icon :name="filtersOpen ? 'arrow-up' : 'filter-o'" />
          </button>
        </div>
        <button v-if="!filtersOpen && section === 'runs' && statusFilter !== 'attention' && attentionStrategies.length"
          type="button" class="attention-link" @click="statusFilter = 'attention'; filtersOpen = true">
          {{ t('v2.live.sectionAttention') }} · {{ attentionStrategies.length }} <van-icon name="arrow" />
        </button>
        <div id="run-filters" v-show="filtersOpen">
          <div v-if="section === 'mine' || modeBase.length" class="filter-row">
            <div class="search-field">
              <van-icon name="search" />
              <input ref="searchInput" v-model.trim="keyword" type="text" inputmode="search" role="searchbox" :aria-label="t('v2.live.searchPlaceholder')" :placeholder="t('v2.live.searchPlaceholder')" @keydown.esc="filtersOpen = false" @keydown.enter="filtersOpen = false">
              <button v-if="keyword" type="button" :aria-label="t('v2.live.clearSearch')" @click="keyword = ''; searchInput?.focus()">
                <van-icon name="cross" />
              </button>
            </div>
          </div>

          <div v-if="section === 'mine' || modeBase.length" class="mode-tabs" role="tablist" :aria-label="t('v2.live.modeFilter')">
            <button
              v-for="mode in modeFilters"
              :key="mode.key"
              type="button"
              role="tab"
              :aria-selected="executionMode === mode.key"
              :class="[mode.key, { active: executionMode === mode.key }]"
              @click="executionMode = mode.key"
            >
              {{ mode.label }} <b>{{ mode.count }}</b>
            </button>
          </div>

          <div class="status-tabs" role="tablist" :aria-label="t('v2.live.statusFilter')">
            <button
              v-for="tab in statusTabs"
              :key="tab.key"
              type="button"
              role="tab"
              :aria-selected="statusFilter === tab.key"
              :class="{ active: statusFilter === tab.key }"
              @click="statusFilter = tab.key"
            >
              {{ tab.label }} <b>{{ tab.count }}</b>
            </button>
          </div>
        </div>
        <div v-if="keyword && !filtersOpen" class="search-count" role="status">
          <button type="button" :aria-label="t('v2.live.clearSearch')" @click="keyword = ''">{{ keyword }} <van-icon name="cross" /></button>
        </div>
        <div class="strategy-list" :aria-label="sectionTitle" role="group">
          <article
            v-for="item in filteredStrategies"
            :key="item.id"
            class="strategy-row"
            role="link" tabindex="0"
            @keydown.enter="openStrategy(item)" @keydown.space.prevent="openStrategy(item)"
            @click="openStrategy(item)"
          >
            <div class="strategy-head">
              <AssetLogo :asset="strategyAsset(item)" />
              <div class="strategy-identity">
                <h3 :title="strategyName(item)" :aria-label="strategyName(item)">
                  <span v-for="(part, index) in strategyNameParts(item)" :key="index">{{ part }}</span>
                </h3>
                <van-icon name="arrow" />
                <p class="strategy-meta">
                  <span>{{ strategySymbol(item) || '—' }}</span>
                  <span class="timeframe" v-if="strategyTimeframe(item)">{{ strategyTimeframe(item) }}</span>
                  <span class="execution-mode">{{ executionModeLabel(item) }}</span>
                  <span v-if="exchangeName(item)">{{ exchangeName(item) }}</span>
                </p>
                <span :class="['status-label', statusTone(item)]">{{ statusLabel(item) }}</span>
              </div>
            </div>

            <div class="strategy-metrics">
              <div>
                <span>{{ t('v2.live.todayPnl') }}</span>
                <strong :class="pnlClass(todayPnl(item))">{{ money(todayPnl(item)) }}</strong>
              </div>
              <div>
                <span>{{ t('v2.live.totalPnl') }}</span>
                <strong :class="pnlClass(totalPnl(item))">{{ money(totalPnl(item)) }}</strong>
              </div>
              <div>
                <span>{{ t('v2.live.capitalCurrency', { currency: strategyCurrency(item) || '—' }) }}</span>
                <strong>{{ money(strategyCapital(item), false) }}</strong>
              </div>
            </div>

            <footer v-if="section === 'runs' || pendingCount(item) > 0" class="strategy-footer">
              <span v-if="pendingCount(item) > 0" class="pending-orders">{{ t('v2.live.pendingOrders', { count: pendingCount(item) }) }}</span>
              <template v-if="section === 'runs'">
                <span>{{ marketLabel(item) }}</span>
                <span v-if="leverageOf(item) != null">{{ t('v2.live.leverageTag', { value: leverageOf(item) }) }}</span>
                <time>{{ activityLabel(item) }}</time>
              </template>
            </footer>
          </article>

          <van-loading v-if="loading && !modeStrategies.length" vertical>{{ t('common.loading') }}</van-loading>
          <button v-else-if="failed && !modeStrategies.length" type="button" class="load-button" @click="loadData">
            {{ t('audit.loadFailed') }}
          </button>
          <van-empty v-else-if="!filteredStrategies.length" :description="emptyDescription">
            <button v-if="section === 'runs' && allStrategies.length && !keyword" class="v2-primary" @click="selectSection('mine')">{{ t('audit.allStrategies') }}</button>
            <button v-else-if="keyword" class="v2-primary" @click="keyword = ''">{{ t('v2.live.clearSearch') }}</button>
            <button v-else class="v2-primary" @click="router.push('/trading/create')">{{ t('v2.common.createStrategy') }}</button>
          </van-empty>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import AssetLogo from '@/components/AssetLogo.vue'
import { isPaperRun, paperAccounts } from '@/components/run-tools/client'
import StrategyHub from './StrategyHub.vue'
import RunSummary from './RunSummary.vue'
import WorkspaceHeader from '@/components/WorkspaceHeader.vue'
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { runtimeNotice } from '@/utils/runtimeNotice'
import { strategyCurrency, strategyTotalPnl as totalPnl } from '@/utils/strategyDisplay'
import { marketApi, strategyApi } from '@/api'
import { useNotificationStore, useStrategyStore } from '@/stores'

defineOptions({ name: 'LiveOverviewV2' })

const { t } = useI18n()
const router = useRouter()
const store = useStrategyStore()
const notifications = useNotificationStore()
const route = useRoute()
const marketplaceEnabled = ref(false)
const sections = computed(() => [
  { key: 'runs', label: 'v2.strategy.myRuntime' },
  { key: 'mine', label: 'assetHome.myStrategies' },
  ...(marketplaceEnabled.value ? [{ key: 'discover', label: 'assetHome.discover' }] : [])
])
const section = ref('runs')
const filtersOpen = ref(false)
const searchInput = ref(null)
async function focusSearch () {
  filtersOpen.value = true
  await nextTick()
  searchInput.value?.focus()
}
const discovery = ref(null)
const refreshing = computed(() => section.value === 'discover' ? !!discovery.value?.loading : loading.value)
function refreshSection () {
  if (section.value === 'discover') return discovery.value?.refresh()
  if (paperAccountIds.value === null) void refreshAccountTypes()
  return loadData()
}
let sectionRevision = 0
function selectSection (key) {
  sectionRevision++
  if (section.value === key && key === (route.query.section || 'runs')) return
  section.value = key
  filtersOpen.value = false
  executionMode.value = 'all'
  keyword.value = ''
  statusFilter.value = key === 'mine' ? 'all' : 'running'
  if (key !== 'discover') void loadData()
  router.replace({ path: '/trading', query: key === 'runs' ? {} : { section: key } })
}
const executionMode = ref('all')
const statusFilter = ref('running')
const keyword = ref('')
const loading = ref(false)
const failed = ref(false)
const refreshedAt = ref(null)
const amountsHidden = ref(false)
let refreshTimer = null

const allStrategies = computed(() => Array.isArray(store.strategies) ? store.strategies : [])
const modeBase = computed(() => section.value === 'mine' ? allStrategies.value : allStrategies.value.filter(item => isRunning(item) || needsAttention(item)))
const modeStrategies = computed(() => executionMode.value === 'all'
  ? modeBase.value
  : modeBase.value.filter(item => executionModeOf(item) === executionMode.value))
const runningStrategies = computed(() => modeStrategies.value.filter(isRunning))
const attentionStrategies = computed(() => modeStrategies.value.filter(needsAttention))
const stoppedStrategies = computed(() => modeStrategies.value.filter(item => !isRunning(item)))
const refreshedLabel = computed(() => refreshedAt.value
  ? t('v2.live.updatedAt', { time: refreshedAt.value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })
  : t('audit.refresh'))
const modeFilters = computed(() => [
  { key: 'all', label: t('v2.live.allModes'), count: modeBase.value.length },
  { key: 'live', label: t('audit.liveMode'), count: modeCount('live') },
  { key: 'paper', label: t('runTools.paper'), count: modeCount('paper') },
  { key: 'signal', label: t('audit.signalMode'), count: modeCount('signal') }
].filter(mode => mode.key !== 'paper' || mode.count || executionMode.value === 'paper'))
const statusTabs = computed(() => section.value === 'runs' ? [
  { key: 'running', label: t('v2.live.running'), count: runningStrategies.value.length },
  { key: 'attention', label: t('v2.live.sectionAttention'), count: attentionStrategies.value.length }
] : [
  { key: 'all', label: t('v2.live.total'), count: modeStrategies.value.length },
  { key: 'stopped', label: t('v2.live.sectionStopped'), count: stoppedStrategies.value.length }
])
const sectionTitle = computed(() => t({
  running: 'v2.live.sectionRunning',
  attention: 'v2.live.sectionAttention',
  stopped: 'v2.live.sectionStopped'
}[statusFilter.value] || 'audit.allStrategies'))
const filteredStrategies = computed(() => {
  const source = statusFilter.value === 'running'
    ? runningStrategies.value
    : statusFilter.value === 'attention'
      ? attentionStrategies.value
      : statusFilter.value === 'stopped'
        ? stoppedStrategies.value
        : modeStrategies.value
  const term = keyword.value.toLowerCase()
  return source.filter(item => !term || [strategyName(item), strategySymbol(item), exchangeName(item), item.id].join(' ').toLowerCase().includes(term))
})
const emptyDescription = computed(() => {
  if (keyword.value) return t('v2.live.noMatches')
  if (statusFilter.value === 'running') return t('v2.live.noRunning')
  return statusFilter.value !== 'all'
    ? t('v2.live.noMatches')
    : t(executionMode.value === 'live' ? 'v2.live.noRunning' : 'v2.strategy.mineEmptyTitle')
})

let activation = 0
const paperAccountIds = ref()
const accountTypesMissing = computed(() => modeBase.value.some(item => executionModeOf(item) === 'unknown'))
const checkingAccounts = computed(() => paperAccountIds.value === undefined && accountTypesMissing.value)
const degraded = computed(() => failed.value || (paperAccountIds.value === null && accountTypesMissing.value))
const summaryStrategies = computed(() => failed.value || accountTypesMissing.value ? [] :
  allStrategies.value.filter(item => executionModeOf(item) === 'live'))

async function refreshAccountTypes() {
  const request = activation
  paperAccountIds.value = undefined
  const ids = await paperAccounts()
  if (request === activation) paperAccountIds.value = ids
}
onActivated(async () => {
  amountsHidden.value = localStorage.getItem('qd.asset.hidden') === '1'
  const request = ++activation
  void refreshAccountTypes()
  const revision = sectionRevision
  const enabled = marketApi.marketplaceEnabled().catch(() => false)
  if (route.query.section !== 'discover') void loadData()
  const available = await enabled
  if (request !== activation) return
  marketplaceEnabled.value = available
  startRefreshTimer()
  if (revision !== sectionRevision && (available || section.value !== 'discover')) return
  const requested = sections.value.find(tab => tab.key === route.query.section)?.key || 'runs'
  if (section.value !== requested) selectSection(requested)
  else if (route.query.section === 'discover') refreshSection()
})
onDeactivated(stopRefreshTimer)
onBeforeUnmount(stopRefreshTimer)

async function loadData() {
  if (loading.value) return
  loading.value = true
  const [strategiesResult, notificationResult] = await Promise.allSettled([
    strategyApi.getList(),
    strategyApi.getUnreadNotificationCount()
  ])
  if (strategiesResult.status === 'fulfilled') {
    failed.value = false
    store.setStrategies(strategiesResult.value.data || [])
    if (!modeBase.value.length) {
      executionMode.value = 'all'
      keyword.value = ''
    }
    refreshedAt.value = new Date()
  } else {
    failed.value = true
  }
  if (notificationResult.status === 'fulfilled') notifications.setUnreadCount(notificationResult.value.data)
  loading.value = false
}

function startRefreshTimer() {
  if (refreshTimer) return
  refreshTimer = window.setInterval(() => {
    if (!document.hidden && section.value !== 'discover') void refreshSection()
  }, 30000)
}

function stopRefreshTimer() {
  activation++
  if (refreshTimer) window.clearInterval(refreshTimer)
  refreshTimer = null
}

function modeCount(mode) {
  return modeBase.value.filter(item => executionModeOf(item) === mode).length
}

function executionModeOf(item) {
  if (String(item?.execution_mode || item?.trading_config?.execution_mode || 'signal').toLowerCase() !== 'live') return 'signal'
  const paper = isPaperRun(item, paperAccountIds.value)
  if (paper == null) return 'unknown'
  return paper ? 'paper' : 'live'
}

function executionModeLabel(item) {
  const mode = executionModeOf(item)
  if (mode === 'unknown') return '—'
  if (mode === 'paper') return t('runTools.paper')
  return t(mode === 'live' ? 'audit.liveMode' : 'audit.signalMode')
}

function health(item) {
  return item?.runtime_health && typeof item.runtime_health === 'object' ? item.runtime_health : {}
}

function healthState(item) {
  const state = health(item)
  if (state.position_drift_blocked || Number(state.position_drift_count || 0) > 0) return 'degraded'
  return String(state.health || (isRunning(item) ? 'unknown' : 'inactive')).toLowerCase()
}

function needsAttention(item) {
  const state = health(item)
  if (typeof state.needs_attention === 'boolean') return state.needs_attention
  return Boolean(item?.error_message) || ['degraded', 'stale', 'offline'].includes(healthState(item)) || Number(state.failed_orders || 0) > 0 || Boolean(state.position_drift_blocked) || Number(state.position_drift_count || 0) > 0
}

function isRunning(item) {
  return String(item?.status || '').toLowerCase() === 'running'
}

function statusTone(item) {
  if (needsAttention(item)) return 'attention'
  return isRunning(item) ? 'running' : 'stopped'
}

function statusLabel(item) {
  const notice = runtimeNotice(item)
  if (notice.label) return t(notice.label)
  if (needsAttention(item)) {
    const state = healthState(item)
    return t(`v2.live.health_${['degraded', 'stale', 'offline'].includes(state) ? state : 'attention'}`)
  }
  return t(isRunning(item) ? 'v2.strategy.statusRunning' : 'v2.strategy.statusStopped')
}

function strategyName(item) {
  return item?.strategy_name || item?.name || t('trading.strategy_fallback', { id: item?.id || '' })
}

function strategyNameParts(item) {
  const name = String(strategyName(item))
  const chars = Array.from(name)
  if (chars.length <= 18) return [name]
  return [chars.slice(0, -8).join(''), chars.slice(-8).join('')]
}

function strategySymbol(item) {
  return String(item?.symbol || item?.trading_config?.symbol || '')
}

function strategyAsset(item) {
  const symbol = strategySymbol(item)
  const market = item?.market || item?.trading_config?.market || item?.market_category || item?.trading_config?.market_category
  const crypto = /^crypto$/i.test(market) || /^crypto:/i.test(symbol) || (!market && /\/(USDT|USDC)(?:$|[:@])/i.test(symbol))
  return { symbol, market: crypto ? 'Crypto' : market }
}

function strategyTimeframe(item) {
  return String(item?.timeframe || item?.trading_config?.timeframe || '')
}

function leverageOf(item) {
  return finiteValue(item?.leverage ?? item?.trading_config?.leverage)
}

function strategyCapital(item) {
  return finiteValue(item?.initial_capital ?? item?.trading_config?.initial_capital)
}

function todayPnl(item) {
  if (Object.prototype.hasOwnProperty.call(item || {}, 'today_pnl')) return finiteValue(item.today_pnl)
  return firstFinite(item?.performance?.today_pnl, health(item).today_pnl)
}

function firstFinite(...values) {
  for (const value of values) {
    const parsed = finiteValue(value)
    if (parsed != null) return parsed
  }
  return null
}

function finiteValue(value) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return null
  return Number(value)
}

function exchangeId(item) {
  return String(item?.exchange_config?.exchange_id || item?.trading_config?.exchange_id || item?.exchange_id || '').toLowerCase()
}

function exchangeName(item) {
  const id = exchangeId(item)
  const labels = { binance: 'Binance', okx: 'OKX', bybit: 'Bybit', gate: 'Gate.io', bitget: 'Bitget', htx: 'HTX', huobi: 'HTX', alpaca: 'Alpaca' }
  return labels[id] || (id ? id.toUpperCase() : '')
}

function marketLabel(item) {
  const type = String(item?.trading_config?.market_type || item?.market_type || '').toLowerCase()
  return t(type === 'spot' ? 'v2.live.spotMarket' : type === 'swap' || type === 'perpetual' ? 'v2.live.swapMarket' : 'v2.live.strategyRuntime')
}

function pendingCount(item) {
  return Number(health(item).pending_orders || 0)
}

function activityValue(item) {
  return health(item).last_heartbeat_at || item?.trading_config?.last_execution_time || item?.trading_config?.last_signal_time || item?.updated_at || item?.created_at || ''
}

function activityTimestamp(item) {
  const value = activityValue(item)
  if (!value) return 0
  const numeric = /^\d+(?:\.\d+)?$/.test(String(value)) ? Number(value) : null
  const parsed = numeric != null ? numeric * (numeric < 100000000000 ? 1000 : 1) : Date.parse(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function activityLabel(item) {
  const timestamp = activityTimestamp(item)
  if (!timestamp) return t('v2.live.noRuntimeData')
  return t('v2.live.lastActive', { time: new Date(timestamp).toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) })
}

function money(value, signed = true) {
  if (amountsHidden.value) return '••••'
  if (value == null || !Number.isFinite(Number(value))) return '—'
  const number = Number(value) || 0
  const magnitude = Math.abs(number)
  if (magnitude > 0 && magnitude < 0.0001) return (number < 0 ? '>' : '<') + (Math.sign(number) * 0.0001).toLocaleString(undefined, { maximumFractionDigits: 4 })
  const precision = magnitude < 0.01 ? 4 : 2
  return `${signed && number > 0 ? '+' : ''}${number.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: precision })}`
}

function pnlClass(value) {
  if (amountsHidden.value) return ''
  const number = Number(value)
  if (!Number.isFinite(number) || number === 0) return ''
  return number > 0 ? 'profit' : 'loss'
}

function openStrategy(item) {
  router.push(`/trading/strategy/${item.id}`)
}
</script>

<style scoped src="./running-overview.css"></style>
