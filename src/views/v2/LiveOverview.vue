<template>
  <div class="v2-page live-page">
    <WorkspaceHeader :title="t('v2.nav.live')">
      <template #actions>
        <button type="button" class="workspace-header-action primary" :aria-label="t('v2.common.createStrategy')" :title="t('v2.common.createStrategy')" @click="router.push('/trading/create')"><van-icon name="plus" /></button>
        <button type="button" class="workspace-header-action" :aria-label="t('audit.refresh')" :title="t('audit.refresh')" :disabled="refreshing" @click="refreshSection"><van-icon name="replay" :class="{ spinning: refreshing }" /></button>
      </template>
    </WorkspaceHeader>
    <nav class="run-tabs" :aria-label="t('v2.nav.live')">
      <button v-for="tab in sections" :key="tab.key" type="button" :aria-pressed="section === tab.key" @click="selectSection(tab.key)">{{ t(tab.label) }}</button>
    </nav>
    <StrategyHub v-if="section === 'discover'" ref="discovery" />
    <template v-else>
      <div v-if="refreshedAt || failed" :class="['system-state', { warning: failed }]">
        <span class="system-status" role="status"><i aria-hidden="true"></i>{{ t(failed ? 'v2.live.systemDegraded' : 'v2.live.systemHealthy') }}</span>
        <small>{{ refreshedLabel }}</small>
      </div>

      <RunSummary v-if="section === 'runs'" :strategies="failed ? [] : allStrategies" :refreshed-at="refreshedAt" />
      <section class="strategy-section">
        <div class="run-toolbar">
          <h2>{{ sectionTitle }} <small>{{ filteredStrategies.length }}</small></h2>
          <button type="button" aria-controls="run-filters" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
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
          <label class="search-field">
            <van-icon name="search" />
            <input v-model.trim="keyword" :placeholder="t('v2.live.searchPlaceholder')">
            <button v-if="keyword" type="button" :aria-label="t('v2.live.clearSearch')" @click="keyword = ''">
              <van-icon name="cross" />
            </button>
          </label>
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
        <div v-if="keyword" class="search-count" role="status"><button type="button" @click="keyword = ''">{{ keyword }} <van-icon name="cross" /></button> {{ t('v2.live.strategyCount', { count: filteredStrategies.length }) }}</div>
        <div class="strategy-list" :aria-label="sectionTitle" role="group">
          <article
            v-for="item in filteredStrategies"
            :key="item.id"
            class="strategy-row"
            role="link" tabindex="0"
            @keydown.enter="openStrategy(item)" @keydown.space.prevent="openStrategy(item)"
            @click="openStrategy(item)"
          >
            <header>
              <AssetLogo :asset="{ symbol: strategySymbol(item), market: item.market || item.trading_config?.market }" />
              <div class="strategy-identity">
                <h3>{{ strategyName(item) }}</h3>
                <p>
                  <strong>{{ strategySymbol(item) || '—' }}</strong>
                  <span v-if="strategyTimeframe(item)">· {{ strategyTimeframe(item) }}</span>
                  <span v-if="exchangeName(item)">· {{ exchangeName(item) }}</span>
                </p>
              </div>
              <span :class="['status-label', statusTone(item)]">{{ statusLabel(item) }}</span>
              <van-icon name="arrow" />
            </header>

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
                <span>{{ t('v2.live.capital') }}</span>
                <strong>{{ money(strategyCapital(item), false) }}</strong>
              </div>
            </div>

            <footer class="strategy-footer">
              <div class="strategy-tags">
                <span :class="['execution-tag', executionModeOf(item)]">{{ executionModeLabel(item) }}</span>
                <span>{{ marketLabel(item) }}</span>
                <span v-if="leverageOf(item) != null">{{ t('v2.live.leverageTag', { value: leverageOf(item) }) }}</span>
                <span>{{ strategyCurrency(item) }}</span>
                <span v-if="createdAtLabel(item)">{{ t('v2.live.createdAt', { date: createdAtLabel(item) }) }}</span>
                <span v-if="pendingCount(item) > 0">{{ t('v2.live.pendingOrders', { count: pendingCount(item) }) }}</span>
              </div>
              <time>{{ activityLabel(item) }}</time>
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
import StrategyHub from './StrategyHub.vue'
import RunSummary from './RunSummary.vue'
import WorkspaceHeader from '@/components/WorkspaceHeader.vue'
import { computed, onActivated, onBeforeUnmount, onDeactivated, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { marketApi, strategyApi } from '@/api'
import { useNotificationStore, useStrategyStore } from '@/stores'

defineOptions({ name: 'LiveOverviewV2' })

const { t, locale } = useI18n()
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
const discovery = ref(null)
const refreshing = computed(() => section.value === 'discover' ? !!discovery.value?.loading : loading.value)
function refreshSection () {
  if (section.value === 'discover') return discovery.value?.refresh()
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
  { key: 'signal', label: t('audit.signalMode'), count: modeCount('signal') }
])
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
  return source
    .filter(item => !term || [strategyName(item), strategySymbol(item), exchangeName(item), item.id].join(' ').toLowerCase().includes(term))
    .slice()
    .sort((left, right) => {
      const runningDiff = Number(isRunning(right)) - Number(isRunning(left))
      if (runningDiff) return runningDiff
      const attentionDiff = Number(needsAttention(right)) - Number(needsAttention(left))
      if (attentionDiff) return attentionDiff
      return activityTimestamp(right) - activityTimestamp(left)
    })
})
const emptyDescription = computed(() => {
  if (keyword.value) return t('v2.live.noMatches')
  if (statusFilter.value === 'running') return t('v2.live.noRunning')
  return statusFilter.value !== 'all'
    ? t('v2.live.noMatches')
    : t(executionMode.value === 'live' ? 'v2.live.noRunning' : 'v2.strategy.mineEmptyTitle')
})

let activation = 0
onActivated(async () => {
  amountsHidden.value = localStorage.getItem('qd.asset.hidden') === '1'
  const request = ++activation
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
  failed.value = false
  const [strategiesResult, notificationResult] = await Promise.allSettled([
    strategyApi.getList(),
    strategyApi.getUnreadNotificationCount()
  ])
  if (strategiesResult.status === 'fulfilled') {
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
    if (!document.hidden && section.value !== 'discover') void loadData()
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
  return String(item?.execution_mode || item?.trading_config?.execution_mode || 'signal').toLowerCase() === 'live' ? 'live' : 'signal'
}

function executionModeLabel(item) {
  return t(executionModeOf(item) === 'live' ? 'audit.liveMode' : 'audit.signalMode')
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
  if (needsAttention(item)) {
    const state = healthState(item)
    return t(`v2.live.health_${['degraded', 'stale', 'offline'].includes(state) ? state : 'attention'}`)
  }
  return t(isRunning(item) ? 'v2.strategy.statusRunning' : 'v2.strategy.statusStopped')
}

function strategyName(item) {
  return item?.strategy_name || item?.name || t('trading.strategy_fallback', { id: item?.id || '' })
}

function strategySymbol(item) {
  return String(item?.symbol || item?.trading_config?.symbol || '')
}

function strategyTimeframe(item) {
  return String(item?.timeframe || item?.trading_config?.timeframe || '')
}

function leverageOf(item) {
  return finiteValue(item?.leverage ?? item?.trading_config?.leverage)
}

function createdAtLabel(item) {
  const value = item?.created_at || item?.createdAt
  if (!value) return ''
  const numeric = /^\d+(?:\.\d+)?$/.test(String(value)) ? Number(value) : null
  const timestamp = numeric != null ? numeric * (numeric < 100000000000 ? 1000 : 1) : Date.parse(value)
  if (!Number.isFinite(timestamp)) return ''
  return new Intl.DateTimeFormat(locale.value, { year: '2-digit', month: '2-digit', day: '2-digit' }).format(new Date(timestamp))
}

function strategyCapital(item) {
  return finiteValue(item?.initial_capital ?? item?.trading_config?.initial_capital)
}

function todayPnl(item) {
  if (Object.prototype.hasOwnProperty.call(item || {}, 'today_pnl')) return finiteValue(item.today_pnl)
  return firstFinite(item?.performance?.today_pnl, health(item).today_pnl)
}

function totalPnl(item) {
  return firstFinite(item?.total_pnl, item?.net_pnl, item?.performance?.total_pnl, item?.performance?.net_pnl)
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

function strategyCurrency(item) {
  const explicit = String(item?.quote_currency || item?.currency || item?.trading_config?.quote_currency || '').toUpperCase()
  if (explicit) return explicit
  const symbol = strategySymbol(item).replace(/^[^:]+:/, '').replace(/@(spot|swap|future|futures)$/i, '')
  if (symbol.includes('/')) return String(symbol.split('/')[1] || '').toUpperCase()
  const market = String(item?.market || item?.trading_config?.market || '').toLowerCase()
  if (market === 'usstock' || exchangeId(item) === 'alpaca') return 'USD'
  if (market === 'astock') return 'CNY'
  if (market === 'hkstock') return 'HKD'
  return 'USDT'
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
