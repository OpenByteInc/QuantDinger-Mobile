<template>
  <figure v-if="series.length > 1">
    <figcaption>
      <strong>{{ $t('professional_report.publication.close') }} <span>{{ report.instrument?.quote_currency }}</span></strong>
      <span>{{ label }}</span>
    </figcaption>
    <div class="chart">
      <div class="plot">
        <svg role="img" :aria-label="description" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0 0H100 M0 50H100 M0 100H100" stroke="var(--report-line)" stroke-width="1" vector-effect="non-scaling-stroke" />
          <polyline :points="points" stroke="var(--report-teal)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        </svg>
        <i :style="{ top: scale(last.close) + '%' }"></i>
      </div>
      <div class="prices" aria-hidden="true">
        <span v-for="value in ticks" :key="value">{{ format(value) }}</span>
      </div>
      <div class="dates">
        <span>{{ firstDate }}</span>
        <span>{{ lastDate }}</span>
      </div>
    </div>
  </figure>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { reportPriceSeries } from '@/utils/professionalReport'

const props = defineProps({
  report: { type: Object, required: true },
  format: { type: Function, required: true }
})
const { t, locale } = useI18n()
const series = computed(() => reportPriceSeries(props.report))
const first = computed(() => series.value[0])
const last = computed(() => series.value.at(-1))
const interval = computed(() => props.report.price_chart?.timeframe || props.report.evidence_snapshot?.timeframe)
const label = computed(() => [interval.value, t('professional_report.publication.points', { count: series.value.length })].filter(Boolean).join(' · '))
const ticks = computed(() => {
  const closes = series.value.map(point => point.close)
  const low = Math.min(...closes)
  const high = Math.max(...closes)
  return low === high ? [low] : [high, (high + low) / 2, low]
})
function scale(close) {
  const [high, , low] = ticks.value
  return low == null ? 50 : (high - close) / (high - low) * 100
}
const points = computed(() => series.value.map((point, index) =>
  [index * 100 / (series.value.length - 1), scale(point.close)].join(',')
).join(' '))
const formatter = computed(() => {
  const options = { month: 'short', day: 'numeric' }
  if (/^\d+[mhH]$/.test(interval.value)) Object.assign(options, { hour: '2-digit', minute: '2-digit', hour12: false })
  else options.year = 'numeric'
  try {
    return new Intl.DateTimeFormat(locale.value, { ...options, timeZone: props.report.instrument?.timezone || 'UTC' })
  } catch {
    return new Intl.DateTimeFormat(locale.value, { ...options, timeZone: 'UTC' })
  }
})
const firstDate = computed(() => formatter.value.format(first.value.timestamp))
const lastDate = computed(() => formatter.value.format(last.value.timestamp))
const description = computed(() => [
  t('professional_report.publication.close'), label.value, firstDate.value, props.format(first.value.close),
  lastDate.value, props.format(last.value.close), props.report.instrument?.quote_currency
].filter(Boolean).join(' · '))
</script>

<style scoped>
figure { margin: 0; color: var(--text-2); font-size: 11px; font-variant-numeric: tabular-nums; }
figcaption, .dates { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 5px; }
figcaption strong { color: var(--report-ink); font-size: 13px; }
figcaption strong span { color: var(--text-2); font-size: 11px; font-weight: 500; }
.chart { display: grid; grid-template-columns: 1fr minmax(0, max-content); gap: 12px; margin-top: 18px; }
.plot { position: relative; height: clamp(110px, 32vw, 196px); min-width: 0; }
svg { display: block; width: 100%; height: 100%; fill: none; overflow: visible; }
i { position: absolute; right: 0; translate: 50% -50%; height: 6px; width: 6px; border-radius: 50%; background: var(--report-teal); }
.prices { display: flex; flex-direction: column; justify-content: space-between; text-align: right; margin: -7px 0; line-height: 14px; }
.prices span:only-child { margin: auto; }
</style>
