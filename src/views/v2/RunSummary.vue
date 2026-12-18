<template>
  <div class="strategy-page">
    <section v-if="group" class="portfolio-section">
      <div class="section-heading">
        <h2>{{ t('home_design.portfolio') }}</h2>
        <div v-if="portfolioGroups.length > 1" class="currency-tabs" role="group" :aria-label="t('assetHome.currency')">
          <button v-for="(item, index) in portfolioGroups" :key="item.key" type="button"
            :aria-pressed="item.key === group.key" @click="selectedKey = item.key">
            {{ item.currency || t('home_design.currencyUnknown') + ' ' + (index + 1) }}
          </button>
        </div>
      </div>
      <p class="portfolio-scope">{{ t('v2.strategy.runningLiveScope', { count: runningLiveCount }) }}</p>
      <div :key="group.key" class="portfolio-group">
        <div class="portfolio-amount">
          <small>{{ t('v2.live.totalPnl') }} · {{ group.currency || t('home_design.currencyUnknown') }}</small>
          <strong>{{ hidden ? '••••' : (group.pnl > 0 ? '+' : '') + formatPortfolioValue(group.pnl) }}</strong>
          <template v-if="!hidden && points.length > 1">
            <ValueTrend :points="points" :currency="group.currency" :label="t('v2.live.totalPnl')" />
            <small class="run-period">{{ periodLabel(points) }}</small>
          </template>
        </div>
        <div><small>{{ t('v2.strategy.cumulativeReturn') }}</small><strong :class="hidden ? '' : valueTone(group.return)">{{ hidden ? '••••' : formatPortfolioPercent(group.return) }}</strong></div>
        <div><small>{{ t('v2.strategy.livePortfolioEquity') }}</small><strong>{{ hidden ? '••••' : formatPortfolioValue(group.equity) }}</strong></div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onActivated, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { homePortfolioGroups, recordRunTrends } from '@/utils/homePortfolio'
import ValueTrend from '../asset-overview/ValueTrend.vue'

const props = defineProps({ strategies: { type: Array, required: true }, refreshedAt: Date })
const { t, locale } = useI18n()
const portfolioGroups = computed(() => homePortfolioGroups(props.strategies))
const selectedKey = ref('')
watch(portfolioGroups, groups => {
  if (groups.length && !groups.some(item => item.key === selectedKey.value)) selectedKey.value = groups[0].key
}, { immediate: true })
const group = computed(() => portfolioGroups.value.find(item => item.key === selectedKey.value))
const trends = ref(new Map())
const points = computed(() => trends.value.get(group.value?.key)?.points || [])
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

const hidden = ref(localStorage.getItem('qd.asset.hidden') === '1')
onActivated(() => { hidden.value = localStorage.getItem('qd.asset.hidden') === '1' })
</script>

<style scoped src="./home-dashboard.css"></style>
<style scoped>
.portfolio-section { padding: 6px 4px; border-bottom: 1px solid var(--hairline); }
.portfolio-section .section-heading { gap: 8px; margin-bottom: 0; }
.section-heading h2 { min-width: 0; overflow-wrap: anywhere; }
.currency-tabs {
  display: flex; flex: none; max-width: 60%; overflow-x: auto; overscroll-behavior-x: contain;
  padding: 3px; border-radius: 10px; background: var(--v2-surface-2); scrollbar-width: none;
}
.currency-tabs::-webkit-scrollbar { display: none; }
.section-heading .currency-tabs button {
  justify-content: center; min-width: 44px; min-height: 32px; padding: 0 8px;
  border-radius: 7px; white-space: nowrap; font-weight: 500;
}
.currency-tabs button:focus-visible { outline-offset: -2px; }
.currency-tabs button[aria-pressed=true] {
  background: var(--v2-surface); color: var(--v2-brand-strong); font-weight: 650;
  box-shadow: 0 1px 4px rgb(0 0 0 / 9%);
}
.portfolio-scope { margin: 0 0 8px; font-size: 12px; color: var(--muted); }
.portfolio-group { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); align-items: center; gap: 12px; padding: 12px 0; }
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
</style>
