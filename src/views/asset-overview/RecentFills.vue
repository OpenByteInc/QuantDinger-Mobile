<template>
  <section class="recent-fills" :aria-busy="loading">
    <div class="sources">
      <select v-model="selected" :aria-label="tr('account')">
        <option v-for="a in accounts" :key="a.id" :value="a.id">{{ accountLabel(a) }}</option>
      </select>
      <button type="button" :disabled="loading" @click="read">{{ tr(loading?'loading':status==='failed'?'retryPage':'refresh') }}</button>
      <metric-hint :label="tr('fills')" :text="tr('fillsNote')" />
    </div>
    <p v-if="restricted">{{ tr('fillRestricted') }}</p>
    <p v-if="!loading && status!=='ok'" class="warn" role="status">{{ tr(status==='unsupported'?'fillUnsupported':status==='partial'?'fillPartial':'fillFailed') }}</p>
    <p v-else-if="!loading && !items.length" role="status">{{ tr('fillNone') }}</p>
    <PagedRows v-if="items.length" :key="sequence" v-slot="{ items: page }" :rows="items" :tr="tr" :size="10">
      <article v-for="(item,i) in page" :key="i" class="fill-row">
        <div>
          <b>{{ item.symbol }}</b>
          <span class="direction" :class="item.side">{{ tr(item.side==='buy'?'fillBuy':'fillSell') }}</span>
          <small v-if="item.product!=='broker'">{{ tr(item.product==='spot'?'spot':'contracts') }}</small>
        </div>
        <time>{{ stamp(item.time) }}</time>
        <div><small>{{ tr('quantity') }}</small><b>{{ fmt(item.quantity,8) }} {{ item.contracts ? tr('fillLots') : '' }}</b></div>
        <div><small>{{ tr('fillPrice') }}</small><b>{{ fmt(item.price,8) }} {{ item.currency }}</b></div>
      </article>
    </PagedRows>
  </section>
</template>

<script>
import { toTimestamp } from '@/utils/chartData'
import MetricHint from './MetricHint.vue'
import PagedRows from './PagedRows.vue'
import { queryFills } from './platform'

export default {
  name: 'RecentFills',
  components: { PagedRows, MetricHint },
  props: {
    accounts: { type: Array, required: true },
    scope: { type: String, required: true },
    tr: { type: Function, required: true },
    fmt: { type: Function, required: true },
    accountLabel: { type: Function, required: true },
    locale: { type: String, required: true }
  },
  data () {
    return { selected: this.accounts[0].id, sequence: 0, items: [], status: '', loading: false, restricted: false }
  },
  watch: {
    selected () { this.read() },
    accounts (rows) {
      if (rows.length && !rows.some(a => a.id === this.selected)) this.selected = rows[0].id
    }
  },
  created () { this.read() },
  methods: {
    stamp (value) {
      if (!value || !['string', 'number'].includes(typeof value)) return '—'
      const raw = String(value).trim()
      if (!raw) return '—'
      const timestamp = toTimestamp(raw)
      if (timestamp == null || !Number.isFinite(new Date(timestamp).getTime())) return '—'
      if (!Number.isFinite(Number(raw)) && !/(Z|[+-]\d\d:?\d\d)$/i.test(raw)) {
        return raw.replace('T', ' ') + ' · ' + this.tr('fillTime')
      }
      return new Date(timestamp).toLocaleString(this.locale)
    },
    async read () {
      const token = ++this.sequence
      this.items = []
      this.loading = true
      this.restricted = false
      try {
        const result = await queryFills(this.scope, this.selected)
        if (token !== this.sequence) return
        if (result?.code !== 1 || !Array.isArray(result.data?.items)) throw new Error('fills')
        this.items = result.data.items
        this.status = result.data.status
        this.restricted = !!result.data.restricted
      } catch {
        if (token === this.sequence) this.status = 'failed'
      } finally {
        if (token === this.sequence) this.loading = false
      }
    }
  }
}
</script>

<style scoped>
.sources {display:flex;gap:8px;align-items:center;margin-bottom:12px}
.sources select,.sources>button {
  min-width:0;min-height:38px;padding:5px 10px;border-radius:var(--control-radius);
  background:var(--sheet);color:var(--ink);font:inherit;font-size:13px;border:1px solid var(--hairline);cursor:pointer
}
.sources select {flex:1;background:var(--ground);text-overflow:ellipsis}
.sources option {color:var(--ink);background:var(--sheet)}
.sources>button {flex-shrink:0}
.sources>button:disabled {opacity:.65;cursor:wait}
.sources>button:enabled:hover,.sources select:hover {border-color:var(--brand)}
.sources :focus-visible {outline:2px solid var(--action);outline-offset:2px}
p {margin:8px 0;line-height:1.5;color:var(--sub);font-size:13px}
.warn {color:color-mix(in srgb,#dc9109 55%,var(--ink))}
.fill-row {
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 10px;align-items:start;font-size:14px;
  font-variant-numeric:tabular-nums;border-top:1px solid var(--hairline);padding:12px 0;overflow-wrap:anywhere
}
.fill-row>* {min-width:0}
.fill-row>div:first-child,.fill-row time {grid-column:1/-1}
.fill-row>div:first-child {font-size:15px}
.fill-row>:last-child {text-align:end}
.fill-row small,.fill-row time {font-size:12px;color:var(--sub)}
.fill-row small {display:block;margin:3px 0}
.fill-row>div:first-child small,.direction {display:inline-block;margin-inline-start:8px}
.direction {font-size:12px;border-radius:5px;padding:2px 6px;color:var(--side);background:color-mix(in srgb,var(--side) 9%,transparent)}
.direction.buy {--side:var(--green)}
.direction.sell {--side:var(--red)}
</style>
