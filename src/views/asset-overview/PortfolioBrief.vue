<template>
  <details v-if="report" class="brief">
    <summary>
      <van-icon name="description" aria-hidden="true" />
      <strong>{{ tr('dailyEntry') }}</strong>
      <span class="badge" :class="{simulated:paper}">{{ tr(paper?'signal':'live') }}</span>
      <small v-if="report.at">{{ time(report.at) }}</small>
      <van-icon class="chevron" name="arrow-down" aria-hidden="true" />
    </summary>
    <div class="body">
      <p v-if="report.failed" role="status">{{ tr('unavailable') }}</p>
      <p v-else-if="!lines.length" role="status">{{ tr('notifications', { time: reportTime }) }}</p>
      <template v-else>
        <p v-for="(line,i) in lines" :key="i">{{ line }}</p>
        <button type="button" :disabled="busy" @click="$emit('ask')">{{ tr('askBrief') }} ↗</button>
      </template>
    </div>
  </details>
</template>

<script>
export default {
  name: 'PortfolioBrief',
  props: {
    paper: Boolean,
    busy: Boolean,
    report: { type: Object, default: null },
    reportTime: { type: String, required: true },
    tr: { type: Function, required: true },
    time: { type: Function, required: true }
  },
  emits: ['ask'],
  computed: {
    lines () {
      const text = this.report?.failed ? '' : (this.report?.text || '').trim()
      const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
      const header = lines[0]?.split(' · ')
      const hasHeader = header?.length === 2 || (header?.length === 3 && /\d+\/\d+$/.test(header[2]))
      if (this.report?.at && lines.length > 1 && hasHeader && /^\d{4}-\d{2}-\d{2}T/.test(header[1])) {
        lines.shift()
      }
      return lines
    }
  }
}
</script>

<style scoped>
.brief {background:var(--sheet);border:1px solid var(--hairline);border-radius:var(--panel-radius);box-shadow:var(--panel-shadow);margin-bottom:10px;overflow-wrap:anywhere}
summary {list-style:none;display:flex;align-items:center;gap:8px;min-height:50px;padding:6px 12px;cursor:pointer;line-height:1.4}
summary::-webkit-details-marker {display:none}
summary .van-icon {font-size:19px;color:var(--action)}
summary .chevron {font-size:15px;color:var(--sub)}
details[open] .chevron {transform:rotate(180deg)}
strong {font-weight:600;font-size:14px}
small {margin-inline-start:auto;color:var(--sub);font-size:11px;text-align:end}
.badge {flex:none;color:var(--action);background:var(--wash);padding:2px 6px;border-radius:5px;font-size:11px;font-weight:600}
.badge.simulated {background:color-mix(in srgb,var(--v2-orange) 10%,var(--sheet));color:var(--v2-orange)}
.body {margin:0 14px;padding:12px 0 6px;border-top:1px solid var(--edge);line-height:1.75;font-size:14px}
p {margin:0 0 10px}
p:first-child {font-weight:550}
button {cursor:pointer;font:inherit;font-weight:600;min-height:40px;padding:0;color:var(--action);border:0;background:none}
button:disabled {opacity:.55;cursor:default}
@media(max-width:360px){summary {gap:6px;padding-inline:10px}small {max-width:38%}}
</style>
