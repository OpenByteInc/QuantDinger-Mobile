<template>
  <section v-for="s in sections" :key="s.type" class="holding-group">
    <header>
      <b><i :style="{ background: typeColor(s.type) }" />{{ typeLabel(s.type) }} · {{ s.totalRows ?? s.rows.length }}</b>
      <span v-if="s.mixed">{{ tr('separate') }}</span>
      <span v-else-if="s.value != null">{{ s.incomplete ? tr('valued') + ' · ' : '' }}{{ money(s.value) }} {{ ccy }}</span>
      <span v-else-if="s.notional != null">{{ tr('notional') }}{{ s.partialNotional ? ' *' : '' }} · {{ money(s.notional) }} {{ ccy }}</span>
      <span v-else>{{ tr('unpriced') }}</span>
    </header>
    <details v-for="r in s.rows" :key="rowKey(r)" @toggle="reveal">
      <summary>
        <AssetLogo :asset="r.market === 'Cash' && ['USDT','USDC'].includes(r.symbol) ? { market: 'Crypto', symbol: r.symbol } : r" />
        <span class="identity">
          <span class="symbol"><b>{{ r.symbol }}</b>
            <span class="badge" :class="{ paper: r.paper }">{{ tr(r.paper ? 'signal' : 'live') }}</span>
            <span v-if="r.side === 'short'" class="short">{{ tr('short') }}</span>
          </span>
          <span class="owner" :title="owner(r)">
            <span v-for="(part,i) in ownerParts(r)" :key="i">{{ part }}</span>
          </span>
        </span>
        <span v-if="r.market !== 'Cash' && (!aggregate || r.count === 1)" class="row-price">
          <b :class="tint(movements.get(r))">{{ quotePrice(r.marketQuote?.price ?? r.mark) }}</b>
          <small v-if="!hidden && movements.get(r) != null" :class="tint(movements.get(r))">
            {{ movements.get(r) > 0 ? '+' : '' }}{{ pct(movements.get(r)) }}
          </small>
          <small v-else>{{ r.currency }}</small>
        </span>
        <span v-else aria-hidden="true"></span>
        <span class="amounts">
          <small v-if="r.contract">{{ tr('notional') }}</small>
          <b>{{ money(r.contract ? r.notional : r.value) }}</b>
          <span v-if="r.market !== 'Cash'" class="pnl">
            {{ tr('smallPnl') }}
            <strong :class="tint(r.pnl)">{{ signed(r.pnl) }}</strong>
          </span>
        </span>
        <van-icon name="arrow-down" aria-hidden="true" />
      </summary>
      <div class="detail">
        <div>{{ label(r.market) }} · {{ owner(r) }} {{ aggregate ? '' : r.group }}</div>
        <dl>
          <div><dt>{{ tr('quantity') }}</dt><dd>{{ fmt(r.quantity,8) }}</dd></div>
          <div v-if="!aggregate && r.market !== 'Cash'"><dt>{{ tr('cost') }}</dt><dd>{{ fmt(r.cost,8) }} {{ r.cost != null ? r.currency : '' }}</dd></div>
          <div v-if="!aggregate && r.market !== 'Cash'"><dt>{{ tr(r.contract ? 'markPrice' : 'valuationPrice') }}</dt><dd>{{ fmt(r.mark,8) }} {{ r.mark != null ? r.currency : '' }}</dd></div>
          <div><dt>{{ tr(r.contract ? 'notional' : 'value') }}</dt><dd>{{ money(r.contract ? r.notional : r.value) }} {{ ccy }}</dd></div>
        </dl>
        <small v-if="!aggregate && !hidden && r.market !== 'Cash'">{{ quoteInfo(r) }}</small>
        <div v-if="r.contract && r.notional == null">{{ tr(r.mark == null ? 'noMark' : 'noMultiplier') }}</div>
        <footer v-if="!aggregate">
          <template v-if="markets.slice(0,6).includes(r.market)">
            <button @click="$emit('action','research',r)">{{ tr('research') }}</button>
            <button @click="$emit('action','chart',r)">{{ tr('chart') }}</button>
          </template>
          <template v-if="r.editable && !hidden">
            <button @click="$emit('action','edit',r)">{{ tr('edit') }}</button>
            <button class="minus" @click="$emit('action','delete',r)">{{ tr('delete') }}</button>
          </template>
        </footer>
      </div>
    </details>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { priceMovement } from './homeSeries.mjs'
import AssetLogo from '@/components/AssetLogo.vue'
import { markets } from './analytics.mjs'

const props = defineProps({
  sections: Array, aggregate: Boolean, hidden: Boolean, ccy: String,
  tr: Function, label: Function, typeLabel: Function, typeColor: Function,
  recent: { type: Array, default: () => [] }, quotePrice: Function, pct: Function,
  money: Function, fmt: Function, tint: Function, quoteInfo: Function
})
defineEmits(['action'])

const movements = computed(() => new Map(props.sections.flatMap(section =>
  section.rows.map(row => [row, priceMovement(row, props.recent).delta]))))

function rowKey (r) {
  return JSON.stringify([props.aggregate, r.id, r.account, r.market, r.symbol, r.currency, r.side, r.paper, r.contract])
}
function owner (r) {
  return props.aggregate && r.count > 1 ? props.tr('accounts') + ' × ' + r.count : r.owner
}
function ownerParts (r) {
  const name = owner(r) || ''
  const split = name.lastIndexOf(' · ')
  return split > 0 ? [name.slice(0, split), name.slice(split)] : [name]
}
function signed (value) {
  const amount = props.money(value)
  return !props.hidden && value > 0 && amount !== '—' ? '+' + amount : amount
}
function reveal (event) {
  if (event.target.open) event.target.scrollIntoView({ block: 'nearest' })
}
</script>

<style scoped>
.holding-group {margin-top:12px;line-height:1.4;font-variant-numeric:tabular-nums}
header {display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;padding:10px 4px;border-block:1px solid var(--hairline);font-size:14px}
header i {display:inline-block;width:3px;height:12px;vertical-align:-1px;border-radius:3px;margin-inline-end:6px}
header span {margin-inline-start:auto;color:var(--sub);font-size:12px;font-weight:500;overflow-wrap:anywhere}
details {scroll-margin-block:8px}
details+details {border-top:1px solid var(--hairline)}
summary {display:grid;grid-template-columns:36px minmax(0,1fr) minmax(0,22%) minmax(0,29%) 12px;align-items:center;gap:9px;min-height:68px;padding-block:11px;cursor:pointer;list-style:none}
summary::-webkit-details-marker {display:none}
summary:focus-visible,button:focus-visible {outline:2px solid var(--brand)}
.asset-logo {width:36px;height:36px}
.row-price { text-align:right; font-size:14px; overflow-wrap:anywhere; }
.row-price small { display:block; margin-top:3px; font-size:12px; }
.row-price small:not(.plus,.minus) { color:var(--sub); }
.symbol {display:flex;align-items:center;flex-wrap:wrap;gap:3px 6px;overflow-wrap:anywhere}
.symbol b,.amounts b {font-size:15px;font-weight:600}
.badge,.short {font-size:11px;line-height:18px;color:var(--action);background:var(--wash);border-radius:4px;padding-inline:5px}
.paper {color:var(--v2-orange);background:color-mix(in srgb,var(--v2-orange) 10%,var(--sheet))}
.short {color:var(--red);background:transparent;padding:0}
.owner,.pnl,.amounts small {display:block;color:var(--sub);font-size:12px}
.owner {display:flex;margin-top:3px}
.owner span {white-space:pre;overflow:hidden;text-overflow:ellipsis}
.owner span+span {flex-shrink:0;max-width:65%}
.amounts {text-align:end;min-width:0;overflow-wrap:anywhere}
.pnl {margin-top:3px}
.pnl strong {font-weight:500;font-size:13px;margin-inline-start:2px}
.plus {color:var(--green)}
.minus {color:var(--red)}
.van-icon {color:var(--sub);font-size:14px}
details[open] .van-icon {transform:rotate(180deg)}
.detail {padding:12px;margin-bottom:10px;border-radius:var(--control-radius);background:var(--ground);font-size:12px;color:var(--sub);overflow-wrap:anywhere}
dl {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0 0}
dl>div:nth-child(even) {text-align:end}
dd {margin:2px 0 0;font-size:14px;color:var(--ink)}
footer {display:flex;gap:6px;flex-wrap:wrap}
button {flex:1 0 auto;max-width:100%;margin-top:10px;min-height:40px;background:var(--sheet);border:1px solid var(--edge);border-radius:7px;color:var(--action);font:inherit;font-size:13px;padding:0 10px}
@media(max-width:360px) {
  summary {gap:6px;grid-template-columns:32px minmax(0,1fr) minmax(0,23%) minmax(0,28%) 10px}
  .asset-logo {width:32px;height:32px}
  .symbol b,.amounts b {font-size:14px}
}
</style>
