<template>
  <div class="strategy-page">
    <section v-if="group" class="portfolio-section">
      <div class="section-heading">
        <div>
          <h2>{{ t('home_design.portfolio') }}</h2>
          <p class="portfolio-scope">{{ t('v2.strategy.runningLiveScope', { count: group.count }) }}</p>
        </div>
        <div v-if="portfolioGroups.length > 1" class="currency-tabs" role="group" :aria-label="t('assetHome.currency')">
          <button v-for="(item, index) in portfolioGroups" :key="item.key" type="button"
            :aria-pressed="item.key === group.key" @click="selectedKey = item.key">
            {{ item.currency || t('home_design.currencyUnknown') + ' ' + (index + 1) }}
          </button>
        </div>
      </div>
      <div :key="group.key" class="portfolio-group">
        <div class="portfolio-amount">
          <small>{{ t('v2.live.totalPnl') }} · {{ group.currency || t('home_design.currencyUnknown') }}</small>
          <strong :class="hidden ? '' : valueTone(group.pnl)">{{ hidden ? '••••' : (group.pnl > 0 ? '+' : '') + formatPortfolioValue(group.pnl) }}</strong>
        </div>
        <div><small>{{ t('v2.strategy.cumulativeReturn') }}</small><strong :class="hidden ? '' : valueTone(group.return)">{{ hidden ? '••••' : formatPortfolioPercent(group.return) }}</strong></div>
        <div class="portfolio-equity">
          <small>{{ t('v2.strategy.livePortfolioEquity') }}</small>
          <strong>{{ hidden ? '••••' : formatPortfolioValue(group.equity) }}<span v-if="group.currency">{{ group.currency }}</span></strong>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onActivated, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { homePortfolioGroups } from '@/utils/homePortfolio'

const props = defineProps({ strategies: { type: Array, required: true } })
const { t, locale } = useI18n()
const portfolioGroups = computed(() => homePortfolioGroups(props.strategies))
const selectedKey = ref('')
watch(portfolioGroups, groups => {
  if (groups.length && !groups.some(item => item.key === selectedKey.value)) selectedKey.value = groups[0].key
}, { immediate: true })
const group = computed(() => portfolioGroups.value.find(item => item.key === selectedKey.value))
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
.portfolio-section {
  margin: 2px 0 12px;
  padding: 14px 16px;
  border: 1px solid var(--hairline);
  border-radius: var(--panel-radius, 16px);
  background: var(--v2-surface-2);
}
.portfolio-section .section-heading { gap: 8px; margin-bottom: 16px; }
.section-heading h2 { min-width: 0; overflow-wrap: anywhere; }
.currency-tabs {
  display: flex; flex: none; max-width: 54%; overflow-x: auto; overscroll-behavior-x: contain;
  padding: 2px; border-radius: 10px; background: var(--v2-surface); scrollbar-width: none;
}
.currency-tabs::-webkit-scrollbar { display: none; }
.section-heading .currency-tabs button {
  justify-content: center; min-width: 44px; min-height: 36px; padding: 0 8px;
  border-radius: 7px; white-space: nowrap; font-weight: 500;
}
.currency-tabs button:focus-visible { outline-offset: -2px; }
.currency-tabs button[aria-pressed=true] {
  background: var(--v2-brand); color: var(--v2-on-brand); font-weight: 650;
  box-shadow: 0 1px 4px rgb(0 0 0 / 9%);
}
.portfolio-scope { margin: 3px 0 0; font-size: 12px; color: var(--muted); }
.portfolio-group {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  align-items: baseline;
  gap: 12px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.portfolio-amount { text-align: left; }
.portfolio-group small { display: block; font-size: 12px; color: var(--muted); }
.portfolio-group strong { display: block; margin-top: 4px; font-size: 20px; font-weight: 650; line-height: 1.2; }
.portfolio-amount strong { font-size: clamp(22px, 7vw, 30px); letter-spacing: -.03em; }
.portfolio-equity {
  grid-column: 1 / -1;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--hairline);
}
.portfolio-equity small { text-align: left; }
.portfolio-equity strong { min-width: 0; margin: 0; font-size: 15px; }
.portfolio-equity span { margin-inline-start: 5px; font-size: 11px; font-weight: 500; color: var(--muted); }
@media (max-width: 360px) {
  .portfolio-section { padding: 12px; }
  .section-heading h2 { font-size: 15px; }
  .portfolio-group { gap: 8px; }
}
</style>
