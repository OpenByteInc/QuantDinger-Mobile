<template>
  <div v-if="segments.length" :class="['report-summary-periods', { compact }]">
    <div v-for="(segment, index) in segments" :key="index">
      <span>{{ segment.label }}</span>
      <p>{{ segment.text }}</p>
    </div>
  </div>
  <p v-else :class="['report-summary-prose', { compact }]"><ReportText :text="text || '--'" /></p>
</template>

<script>
import ReportText from './ReportText.vue'
import { reportSummarySegments } from '@/utils/professionalReport'

export default {
  name: 'ReportSummary',
  components: { ReportText },
  props: {
    text: { type: String, default: '' },
    compact: { type: Boolean, default: false }
  },
  computed: {
    segments() { return reportSummarySegments(this.text) }
  }
}
</script>

<style scoped>
.report-summary-periods { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 20px; }
.report-summary-periods > div { min-width: 0; padding-left: 10px; border-left: 2px solid var(--border); }
.report-summary-periods span { color: var(--text); font-size: 11px; font-weight: 600; }
.report-summary-periods p, .report-summary-prose { margin: 3px 0 0; color: var(--text-2); font-size: 13px; line-height: 1.65; overflow-wrap: anywhere; }
.report-summary-prose { margin: 0; white-space: pre-line; }
.report-summary-periods.compact { gap: 10px 12px; }
.compact p, .report-summary-prose.compact { font-size: 12px; line-height: 1.55; }
@media (max-width: 360px) { .report-summary-periods { grid-template-columns: 1fr; gap: 10px; } }
</style>
