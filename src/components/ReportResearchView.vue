<template>
  <section v-if="view" :class="['research-view', { compact }]">
    <h3>{{ $t('professional_report.view.title') }}</h3>
    <div v-for="row in view.rows" :key="row.key" class="view-row">
      <div class="view-heading">
        <span>
          {{ $t('professional_report.view.' + row.key) }}
          <template v-if="row.key === 'short_term' && view.timeframe"> · {{ view.timeframe }}</template>
        </span>
        <strong v-if="row.direction" :class="row.direction">
          {{ $t(row.direction === 'uncertain' ? 'professional_report.view.uncertain' : 'professional_report.bias_' + row.direction) }}
        </strong>
        <strong v-if="row.valuation">{{ $t('professional_report.view.' + row.valuation) }}</strong>
        <strong v-if="row.status">{{ $t('professional_report.view.' + row.status) }}</strong>
      </div>
      <p v-if="row.rationale">{{ row.rationale }}</p>
    </div>
    <details v-if="view.cases.length" :open="!compact">
      <summary>{{ $t('professional_report.view.conditions') }}</summary>
      <div v-for="scenario in view.cases" :key="scenario.key" class="view-row">
        <strong :class="scenario.key">{{ $t('professional_report.view.' + scenario.key) }}</strong>
        <p v-if="scenario.trigger"><b>{{ $t('professional_report.view.trigger') }}</b>{{ scenario.trigger }}</p>
        <p v-if="scenario.invalidation"><b>{{ $t('professional_report.invalidation') }}</b>{{ scenario.invalidation }}</p>
      </div>
    </details>
  </section>
</template>

<script>
export default {
  name: 'ReportResearchView',
  props: {
    view: { type: Object, default: null },
    compact: { type: Boolean, default: false }
  }
}
</script>

<style scoped>
.research-view { display: grid; min-width: 0; gap: 12px; padding: 14px 0; border-block: 1px solid var(--border); color: var(--text); font-size: 13px; line-height: 1.6; overflow-wrap: anywhere; }
.research-view.compact { margin-bottom: 14px; gap: 10px; font-size: 12px; }
.research-view h3 { margin: 0; font-size: 14px; font-weight: 600; }
.view-heading { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 10px; }
.view-heading span { margin-right: auto; }
.view-row strong { font-weight: 600; }
.bullish, .bull_case { color: var(--up); }
.bearish, .bear_case { color: var(--down); }
.view-row p { margin: 4px 0 0; color: var(--text-2); }
.view-row b { margin-right: 8px; font-weight: 500; color: var(--text); }
.research-view summary { cursor: pointer; color: var(--accent-ink); font-weight: 500; line-height: 40px; }
.research-view details .view-row + .view-row { margin-top: 12px; }
.research-view details:not([open]) { margin-block: -8px; }
</style>
