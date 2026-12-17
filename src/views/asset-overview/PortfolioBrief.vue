<template>
  <details v-if="report" class="brief">
    <summary>
      <van-icon name="star" aria-hidden="true" />
      <strong>{{ tr('dailyEntry') }}</strong>
      <span class="badge" :class="{simulated:paper}">{{ tr(paper?'signal':'live') }}</span>
      <small v-if="report.at">{{ time(report.at) }}</small>
      <span v-if="lines.length" class="headline">{{ sections[0].body }}</span>
      <van-icon class="chevron" name="arrow-down" aria-hidden="true" />
    </summary>
    <div class="body">
      <div v-if="summary" class="review">
        <div class="period">
          <span v-if="summary.start">{{ time(summary.start) }} – {{ time(summary.end) }}</span>
          <span :class="{partial:summary.included < summary.accounts}">{{ tr('accounts') }} {{ summary.included }}/{{ summary.accounts }}<template v-if="summary.included < summary.accounts"> · {{ tr('partial') }}</template></span>
        </div>
        <dl v-if="metrics.length" class="metrics">
          <div v-for="item in metrics" :key="item.label">
            <dt>{{ item.label }}</dt>
            <dd :class="item.tone">{{ item.value }}</dd>
          </div>
        </dl>
      </div>
      <div v-if="drivers.length" class="drivers">
        <span>{{ tr('drivers', { currency: summary.currency }) }}</span>
        <button v-for="(row,i) in drivers" :key="i" type="button" @click="$emit('locate', row.symbol)">
          {{ row.symbol }} <b :class="row.tone">{{ row.value }}</b>
        </button>
      </div>
      <p v-if="report.failed" role="status">{{ tr('unavailable') }}</p>
      <p v-else-if="!lines.length" role="status">{{ tr('notifications', { time: reportTime }) }}</p>
      <template v-else>
        <header class="news-heading">
          <strong>{{ tr('holdingNews') }}</strong>
          <button type="button" @click="$emit('settings')">{{ tr('dailyEntrySettings') }} <van-icon name="setting-o" /></button>
        </header>
        <div v-if="covered.length" class="news-tabs">
          <button type="button" :aria-pressed="!activeSymbol" @click="selected = ''">{{ tr('all') }}</button>
          <button v-for="symbol in covered" :key="symbol" type="button" :aria-pressed="activeSymbol === symbol" @click="selected = symbol">{{ symbol }}</button>
        </div>
        <div class="story">
          <p v-for="(part,i) in visibleStories" :key="i">
            <b v-if="part.heading">{{ part.heading }}</b>{{ part.body }}
          </p>
        </div>
        <button type="button" :disabled="busy" @click="$emit('ask')">{{ tr('askBrief') }} ↗</button>
      </template>
    </div>
  </details>
</template>

<script>
import { mentionsHolding } from './homeSeries.mjs'

export default {
  name: 'PortfolioBrief',
  props: {
    positions: { type: Array, default: () => [] },
    paper: Boolean,
    busy: Boolean,
    locale: { type: String, default: undefined },
    report: { type: Object, default: null },
    reportTime: { type: String, required: true },
    tr: { type: Function, required: true },
    time: { type: Function, required: true }
  },
  emits: ['ask', 'locate', 'settings'],
  data () { return { selected: '' } },
  methods: {
    figure (label, n, percent = false) {
      const digits = percent ? 4 : 2
      const value = n.toLocaleString(this.locale, { minimumFractionDigits: 2, maximumFractionDigits: digits, signDisplay: 'exceptZero' })
      return { label, value: value + (percent ? '%' : ''), tone: n < 0 ? 'minus' : n > 0 ? 'plus' : '' }
    }
  },
  computed: {
    covered () {
      const symbols = this.positions.filter(row => row.market !== 'Cash' && row.symbol &&
        this.lines.some(line => mentionsHolding(line, row))).map(row => row.symbol)
      return [...new Set(symbols)]
    },
    activeSymbol () {
      return this.covered.includes(this.selected) ? this.selected : ''
    },
    visibleStories () {
      if (!this.activeSymbol) return this.sections
      const rows = this.positions.filter(row => row.symbol === this.activeSymbol)
      return this.sections.filter((_, i) => rows.some(row => mentionsHolding(this.lines[i], row)))
    },
    summary () {
      const summary = this.report?.summary
      return this.lines.length && summary?.accounts ? summary : null
    },
    metrics () {
      const s = this.summary
      if (!s) return []
      const result = []
      if (Number.isFinite(s.pnl)) result.push(this.figure(this.tr('gain') + ' · ' + s.currency, s.pnl))
      if (Number.isFinite(s.returnPct)) result.push(this.figure(this.tr('return') + ' · USD', s.returnPct, true))
      for (const symbol of ['SPY', 'BTC']) {
        const change = s.references?.[symbol]
        if (Number.isFinite(change)) result.push(this.figure(symbol + ' · USD', change, true))
      }
      return result
    },
    drivers () {
      return (this.summary?.drivers || []).filter(r => Number.isFinite(r.amount)).map(r => ({
        symbol: r.symbol, ...this.figure(r.symbol, r.amount)
      }))
    },
    sections () {
      return this.lines.map(line => {
        const found = line.match(/^(?:\[([^\]]{1,60})\]|【([^】]{1,60})】)\s*(.+)$/)
        return found ? { heading: found[1] || found[2], body: found[3] } : { body: line }
      })
    },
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
.drivers {display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:6px 0 8px;color:var(--sub);font-size:13px}
.drivers button {display:inline-flex;align-items:center;gap:6px;background:transparent;border:0;padding:4px 0;color:var(--ink);font:inherit;font-weight:550;cursor:pointer;min-height:32px}
.drivers button:hover {text-decoration:underline}
.drivers b {font-variant-numeric:tabular-nums;white-space:nowrap}
.drivers .plus {color:var(--green)}
.drivers .minus {color:var(--red)}
@media(max-width:620px){.drivers span {width:100%}.drivers button {min-height:36px}}
.period {display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;margin:8px 0;color:var(--sub);font-size:12px}
.period .partial {font-weight:600;color:var(--ink)}
.metrics {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));margin:10px 0;padding:10px 14px;background:var(--wash);border-radius:10px;gap:10px 16px}
.metrics dt {color:var(--sub);font-size:12px}
.metrics dd {margin:0;font-variant-numeric:tabular-nums;font-size:17px;font-weight:650}
.metrics .plus {color:var(--green)}
.metrics .minus {color:var(--red)}
.story {display:grid;gap:12px}
.story p {margin:0}
.story p:first-child {font-weight:600}
.story b {display:block;color:var(--action);font-weight:600;font-size:13px}
@media(max-width:620px){.metrics {grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:10px}.metrics dd {font-size:15px}.story {gap:10px}}
.story {margin-bottom:8px}
.brief { background:var(--panel-tint); border:0; border-radius:15px; margin:0 -2px 12px; }
.brief summary { flex-wrap:wrap; gap:4px 7px; padding:12px 36px 12px 14px; position:relative; }
.brief summary strong { color:var(--action); }
.brief summary .chevron { position:absolute; right:14px; top:calc(50% - 8px); }
.headline { flex-basis:100%; font-size:16px; line-height:1.45; font-weight:650; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; }
.brief[open] .headline { display:none; }
.brief .story p { padding:0 0 16px 12px; border-left:2px solid var(--edge); font-size:15px; line-height:1.65; }
.brief .story b { display:block; color:var(--action); margin-bottom:4px; }
.brief[open] { background:var(--sheet); }
.news-heading,.news-tabs { display:flex; align-items:center; gap:6px; }
.news-heading { justify-content:space-between; margin-top:10px; }
.news-heading strong { font-size:18px; }
.news-heading button { padding:0; min-height:44px; color:var(--action); border:0; background:none; }
.news-tabs { overflow-x:auto; padding:4px 0; margin-bottom:12px; }
.news-tabs button { flex:none; margin:0; padding:6px 12px; width:auto; min-height:36px; background:var(--ground); color:var(--sub); border:0; border-radius:10px; }
.news-tabs button[aria-pressed=true] { background:var(--ink); color:var(--sheet); }
.brief .story b { position:relative; font-size:15px; }
.brief .story b::before { content:''; position:absolute; top:8px; left:-17px; width:8px; height:8px; background:var(--action); border-radius:50%; }
</style>
