<template>
  <header class="publication" :class="{ compact }">
    <div class="masthead">
      <span><strong>{{ $t('common.app_name') }}</strong> <b>{{ $t('ai_chat.researchBrand') }}</b></span>
      <time v-if="date" :datetime="date">{{ date }}</time>
    </div>
    <div v-if="ticker || market || issuer" class="byline">
      <b v-if="ticker && (issuer || headline)">{{ ticker }}</b>
      <span v-if="market">{{ market }}</span>
      <span v-if="issuer && headline">{{ issuer }}</span>
    </div>
    <component :is="compact ? 'h3' : 'h1'" v-if="headline || issuer || ticker" v-bind="prose"><ReportText :text="headline || issuer || ticker" /></component>
    <ReportSummary v-if="summary" v-bind="prose" :text="summary" :compact="compact" />
    <p v-if="report.methodology?.note_incomplete === true" class="partial-note" role="status">
      {{ $t('professional_report.publication.incomplete') }}
    </p>
  </header>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { reportProseAttrs } from '@/utils/professionalReport'
import ReportSummary from './ReportSummary.vue'
import ReportText from './ReportText.vue'

const props = defineProps({
  report: { type: Object, required: true },
  summary: { type: String, default: '' },
  compact: { type: Boolean, default: false }
})
const { t, te } = useI18n()
const prose = computed(() => reportProseAttrs(props.report.language))
const instrument = computed(() => props.report.instrument || {})
const ticker = computed(() => instrument.value.canonical_symbol || instrument.value.symbol)
const issuer = computed(() => {
  const name = instrument.value.name || props.report.evidence_snapshot?.collection?.equity?.company?.name
  return name !== ticker.value && name !== instrument.value.symbol ? name : ''
})
const market = computed(() => {
  const raw = String(instrument.value.market || '').toLowerCase()
  const key = 'ai_analysis.market_' + (raw === 'cnstock' ? 'chinastock' : raw)
  return te(key) ? t(key) : instrument.value.market
})
const headline = computed(() => {
  const title = props.report.research_note?.headline
  return typeof title === 'string' ? title.trim() : ''
})
const date = computed(() => String(props.report.generated_at || props.report.as_of || '').match(/^\d{4}-\d\d-\d\d/)?.[0])
</script>

<style>
@import '@fontsource-variable/source-serif-4';
.analysis-report-card, .professional-report {
  --report-ink: #112840;
  --report-teal: #007a73;
  --report-serif: 'Source Serif 4 Variable', Georgia, 'Songti SC', 'Noto Serif CJK SC', serif;
  --report-line: color-mix(in srgb, var(--report-ink) 21%, transparent);
  --report-body: color-mix(in srgb, var(--report-ink) 86%, var(--bg-elevated));
}
html[data-theme='dark'] .analysis-report-card, html[data-theme='dark'] .professional-report {
  --report-ink: #e3eef8;
  --report-teal: #67d8c8;
}
</style>

<style scoped>
.publication { min-width: 0; color: var(--report-ink); overflow-wrap: anywhere; }
.partial-note { margin: 12px 0 0; padding-inline-start: 9px; border-inline-start: 2px solid var(--c-amber); color: var(--text-2); font-size: 12px; line-height: 1.6; }
.masthead, .masthead span, .byline { display: flex; flex-wrap: wrap; gap: 4px 9px; align-items: baseline; }
.masthead { justify-content: space-between; padding: 9px 0; border-bottom: 3px solid currentColor; }
.masthead strong { font: 700 22px/1.1 var(--report-serif); letter-spacing: -.035em; }
.masthead b { font-size: 10px; font-weight: 700; letter-spacing: .15em; color: var(--report-teal); }
.masthead time { font-size: 11px; font-variant-numeric: tabular-nums; }
.byline { margin-top: 17px; color: var(--text-2); font-size: 12px; line-height: 1.45; }
.byline b { color: var(--report-teal); font-weight: 700; letter-spacing: .035em; }
.byline span + span { flex: 1 1 140px; }
h1, h3 { margin: 9px 0 0; font: 680 clamp(24px, 6.3vw, 36px)/1.3 var(--report-serif); text-wrap: balance; }
.publication :deep(.report-summary-prose), .publication :deep(.report-summary-periods) { margin-block: 12px 0; color: var(--report-body); font-size: 16px; line-height: 1.72; }
.compact .masthead { padding: 0 0 8px; border-bottom-width: 2px; }
.compact .masthead strong { font-size: 17px; }
.compact .masthead b { font-size: 9px; letter-spacing: .1em; }
.compact .masthead time { font-size: 10px; }
.compact .byline { margin-top: 11px; font-size: 11px; }
.compact h3 { font-size: 22px; }
.compact :deep(.report-summary-prose), .compact :deep(.report-summary-periods) { margin-top: 8px; font-size: 14px; }
</style>
