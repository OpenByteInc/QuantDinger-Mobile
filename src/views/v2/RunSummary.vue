<template>
  <div class="strategy-page">
    <section v-if="portfolioGroups.length" class="portfolio-section">
      <div class="section-heading"><h2>{{ t('home_design.portfolio') }}</h2></div>
      <p class="portfolio-scope">{{ t('v2.strategy.runningLiveScope', { count: runningLiveCount }) }}</p>
      <div v-for="group in portfolioGroups" :key="group.key" class="portfolio-group">
        <div class="portfolio-amount">
          <small>{{ t('v2.live.totalPnl') }} · {{ group.currency || t('home_design.currencyUnknown') }}</small>
          <strong>{{ hidden ? '••••' : (group.pnl > 0 ? '+' : '') + formatPortfolioValue(group.pnl) }}</strong>
          <template v-if="!hidden && trends.get(group.key)?.points.length > 1">
            <ValueTrend :points="trends.get(group.key).points" :currency="group.currency" :label="t('v2.live.totalPnl')" />
            <small class="run-period">{{ periodLabel(trends.get(group.key).points) }}</small>
          </template>
        </div>
        <div><small>{{ t('v2.strategy.cumulativeReturn') }}</small><strong :class="hidden ? '' : valueTone(group.return)">{{ hidden ? '••••' : formatPortfolioPercent(group.return) }}</strong></div>
        <div><small>{{ t('v2.strategy.livePortfolioEquity') }}</small><strong>{{ hidden ? '••••' : formatPortfolioValue(group.equity) }}</strong></div>
      </div>
    </section>
    <details class="positions" @toggle="onToggle">
      <summary>{{ tr('strategy') }}</summary>
      <p>{{ tr('strategyNote') }}</p>
      <van-loading v-if="loading" size="18">{{ t('common.loading') }}</van-loading>
      <button v-else-if="failed" type="button" @click="load">{{ t('audit.loadFailed') }} · {{ t('v2.common.retry') }}</button>
      <p v-else-if="pending">{{ tr('pending') }}</p>
      <p v-else-if="!positions.length">{{ tr('noData') }}</p>
      <label v-if="strategyList.residuals" class="residual-toggle">
        <input v-model="showResiduals" type="checkbox" />{{ t('assetHome.showResiduals', { count: strategyList.residuals }) }}
      </label>
      <article v-for="s in strategyList.items" :key="s.key + s.id + s.side">
        <b>{{ s.name }}</b>
        <small>{{ tr(s.account.paper ? 'signal' : 'live') }} · {{ s.account.name }} · {{ tr(s.assetType) }} · {{ s.symbol }}</small>
        <small class="warning" v-if="s.status !== 'running'">{{ tr('stillOpen') }}</small>
        <small class="warning" v-if="s.shared > 1">{{ tr('overlap') }} × {{ s.shared }}</small>
        <div>
          <span>{{ tr(s.side) }} · {{ quantity(s.quantity) }}</span>
          <button type="button" @click="openHolding(s)">{{ tr('holdings') }} <van-icon name="arrow" /></button>
        </div>
      </article>
    </details>
  </div>
</template>

<script setup>
import { computed, onActivated, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { homePortfolioGroups, recordRunTrends } from '@/utils/homePortfolio'
import ValueTrend from '../asset-overview/ValueTrend.vue'
import { query } from '../asset-overview/platform'
import { strategyPositions, strategyDisplay } from '../asset-overview/analytics.mjs'

const props = defineProps({ strategies: { type: Array, required: true }, refreshedAt: Date })
const { t, locale } = useI18n()
const router = useRouter()
const tr = key => t('assetHome.' + key)
const portfolioGroups = computed(() => homePortfolioGroups(props.strategies))
const trends = ref(new Map())
watch(() => props.refreshedAt, time => {
  if (time) trends.value = recordRunTrends(trends.value, portfolioGroups.value, Math.floor(time.getTime() / 1000))
}, { immediate: true })
function periodLabel(points) {
  const fmt = new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  return [points[0], points.at(-1)].map(([at]) => fmt.format(at * 1000)).join(' – ')
}
const runningLiveCount = computed(() => portfolioGroups.value.reduce((sum, group) => sum + group.count, 0))
function finiteNumber(value) { return value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value) }
function formatPortfolioPercent(value) {
  const number = finiteNumber(value)
  if (number == null) return '—'
  const normalized = Object.is(number, -0) ? 0 : number
  return `${normalized > 0 ? '+' : ''}${normalized.toFixed(Math.abs(normalized) < 1 ? 2 : 1)}%`
}
function formatPortfolioValue(value) { return value == null ? '—' : new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) }
function valueTone(value) { const number = Number(value); return !Number.isFinite(number) || number === 0 ? '' : number > 0 ? 'up' : 'down' }

const loading = ref(false)
const failed = ref(false)
const pending = ref(false)
const positions = ref([])
const fresh = ref(false)
const showResiduals = ref(false)
const strategyList = computed(() => strategyDisplay(positions.value, showResiduals.value, fresh.value))
const expanded = ref(false)
const hidden = ref(localStorage.getItem('qd.asset.hidden') === '1')
onActivated(() => { hidden.value = localStorage.getItem('qd.asset.hidden') === '1' })
function quantity (value) {
  return hidden.value
    ? '••••' : Number(value).toLocaleString(locale.value, { maximumFractionDigits: value < 0.000001 ? 18 : 8 })
}
function openHolding (position) {
  router.push({ path: '/market', query: { account: position.account.id, symbol: position.symbol } })
}
function onToggle (event) {
  expanded.value = event.target.open
  if (expanded.value) return load()
}
watch(() => props.refreshedAt, () => { if (expanded.value) return load() })
async function load () {
  if (loading.value) return
  loading.value = true
  failed.value = false
  try {
    const response = await query()
    if (response?.code !== 1) throw new Error()
    const book = response.data
    pending.value = !!book.pending
    const age = Math.floor(Date.now() / 1000) - book.snapshot?.at
    fresh.value = age >= 0 && age <= 900
    positions.value = pending.value ? [] : strategyPositions(book.strategies || [], book.snapshot.accounts || [], book.config.accounts)
  } catch {
    failed.value = true
    positions.value = []
  } finally {
    loading.value = false
  }
}
</script>

<style scoped src="./home-dashboard.css"></style>
<style scoped>
.portfolio-section { padding: 6px 4px; border-bottom: 1px solid var(--hairline); }
.portfolio-section .section-heading { margin-bottom: 0; }
.portfolio-section .section-heading h2 { font-size: 17px; }
.portfolio-scope { margin: 0 0 8px; font-size: 12px; color: var(--muted); }
.portfolio-group { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); align-items: center; gap: 12px; padding: 12px 0; }
.portfolio-group + .portfolio-group { border-top: 1px solid var(--hairline); }
.portfolio-group .portfolio-amount { grid-column:1/-1; text-align:left; }
.portfolio-amount .value-trend { height:80px; margin:5px 0; }
.portfolio-amount .run-period { text-align:right; font-size:11px; }
.portfolio-group .portfolio-amount strong { font-size:30px; letter-spacing:-.035em; }
.portfolio-group > div:nth-child(2) { text-align:left; }
.portfolio-group > div { min-width: 0; text-align: right; }
.portfolio-group small { display: block; font-size: 13px; color: var(--muted); }
.portfolio-group strong { display: block; margin-top: 4px; font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
@media (max-width: 360px) {
  .portfolio-group { gap: 8px; }
  .portfolio-group strong { font-size: 15px; }
}
.positions { margin:4px 0 12px; border-bottom:1px solid var(--hairline); font-size:13px; }
.positions summary { display:flex; align-items:center; justify-content:space-between; gap:8px; min-height:48px; list-style:none; font-size:14px; cursor:pointer; font-weight:600; }
.positions summary::-webkit-details-marker { display:none; }
.positions summary::after { content:""; width:7px; height:7px; margin:0 3px 4px; transform:rotate(45deg); border-right:1.5px solid var(--v2-muted); border-bottom:1.5px solid var(--v2-muted); }
.positions[open] summary::after { transform:rotate(225deg); margin:4px 3px 0; }
.positions p,.positions small { display:block; color:var(--muted); line-height:1.6; margin:0 0 8px; font-size:12px; }
.residual-toggle { display:flex; align-items:center; gap:8px; min-height:44px; color:var(--muted); }
.residual-toggle input { flex:none; width:16px; height:16px; accent-color:var(--v2-brand-strong); }
.positions .warning { color:var(--v2-orange) }
.positions article { padding-top:12px; border-top:1px solid var(--hairline); overflow-wrap:anywhere; }
.positions article div { display:flex; align-items:center; justify-content:space-between; }
.positions button { padding:0; border:0; background:transparent; min-height:42px; color:var(--v2-brand-strong); }
</style>
