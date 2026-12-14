<template>
  <section class="market-pulse" :aria-label="t('assetHome.marketOverview')" :aria-busy="loading">
    <div class="market-head">
      <div class="market-meta">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <ellipse cx="12" cy="12" rx="4.5" ry="10" />
          <path d="M2 12h20M4 6.5Q12 10 20 6.5M4 17.5Q12 14 20 17.5" />
        </svg>
        <h2>{{ t('assetHome.marketOverview') }}</h2>
        <span v-if="failed && quotes.length" class="down">{{ t('v2.strategy.marketDataDelayed') }}</span>
        <time v-if="updated" :datetime="updated.toISOString()">{{ updated.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) }}</time>
      </div>
      <div class="market-switch" role="group" :aria-label="t('assetHome.marketOverview')">
        <button v-for="(label, kind) in groups" :key="kind" type="button"
          :aria-pressed="group === kind" @click="group = kind">{{ t('assetHome.' + label) }}</button>
      </div>
    </div>
    <ul v-if="quotes.length" :aria-label="t('assetHome.' + groups[group])">
      <li v-for="quote in quotes" :key="quote.key">
        <span class="quote-name">{{ quote.label }}</span>
        <span class="move" :class="quote.tone">{{ quote.change }}</span>
        <strong :class="quote.tone">{{ quote.price }} <small v-if="quote.unit">{{ quote.unit }}</small></strong>
      </li>
    </ul>
    <div v-else class="market-empty" role="status">
      {{ t(loading ? 'assetHome.loading' : 'assetHome.noQuotes') }}
      <button v-if="!loading" type="button" @click="loadGlobalIndices">{{ t('assetHome.refresh') }}</button>
    </div>
  </section>
</template>

<script setup>
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { globalMarketApi } from '@/api'
import { marketQuotes, quoteDate } from '../asset-overview/marketQuotes.mjs'

const { t, locale } = useI18n()
const groups = { indices: 'indexDay', forex: 'fxDay', commodities: 'commoditiesDay', crypto: 'cryptoDay' }
const group = ref('indices')
const cacheKey = 'qd-mobile-global-markets'
const feed = ref(readSession(cacheKey) || readSession('qd-mobile-global-indices') || {})
const quotes = computed(() => marketQuotes(feed.value[group.value], group.value, locale.value))
const updated = computed(() => quoteDate(feed.value.timestamp))
const loading = ref(false)
const failed = ref(false)
let timer = null
let lastFetch = 0

function readSession (key) {
  try { return JSON.parse(sessionStorage.getItem(key) || 'null') } catch { return null }
}

async function loadGlobalIndices () {
  if (loading.value) return
  loading.value = true
  lastFetch = Date.now()
  try {
    const { data } = await globalMarketApi.getOverview()
    if (!data || !Object.keys(groups).some(key => marketQuotes(data[key], key, locale.value).length)) {
      failed.value = true
      return
    }
    feed.value = data
    failed.value = false
    try { sessionStorage.setItem(cacheKey, JSON.stringify(data)) } catch {}
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

function check () {
  if (!document.hidden && Date.now() - lastFetch >= 60000) return loadGlobalIndices()
}
function start () {
  if (timer != null) return
  check()
  timer = setInterval(check, 60000)
  document.addEventListener('visibilitychange', check)
}
function stop () {
  clearInterval(timer)
  timer = null
  document.removeEventListener('visibilitychange', check)
}

onMounted(start)
onActivated(start)
onDeactivated(stop)
onBeforeUnmount(stop)
defineExpose({ refresh: loadGlobalIndices, loading })
</script>

<style scoped>
.market-pulse { container-type:inline-size; border:1px solid var(--hairline); border-radius:var(--panel-radius); box-shadow:var(--panel-shadow); background:var(--sheet); padding:11px 14px 13px; margin:0 0 12px; }
.market-head,.market-meta,.market-switch,.market-empty { display:flex; align-items:center; gap:7px; }
.market-head { flex-wrap:wrap; justify-content:space-between; gap:8px; margin-bottom:10px; }
.market-meta { color:var(--sub); font-size:11px; flex-wrap:wrap; }
.market-meta svg { color:var(--brand); }
h2 { margin:0; color:var(--ink); font-size:15px; font-weight:620; }
.market-switch { background:var(--ground); border:1px solid var(--hairline); padding:3px; gap:2px; border-radius:var(--control-radius); }
button { font:inherit; font-size:12px; font-weight:500; white-space:nowrap; border:none; background:none; color:var(--sub); border-radius:5px; min-height:36px; padding:4px 8px; cursor:pointer; }
button:focus-visible { outline:2px solid var(--action); outline-offset:1px; }
button[aria-pressed=true] { background:var(--sheet); color:var(--action); font-weight:600; box-shadow:0 1px 3px #0001; }
ul { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); row-gap:11px; list-style:none; padding:0; margin:0; }
li { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:3px 4px; padding-inline-end:12px; font-size:12px; line-height:1.3; }
li:nth-child(even) { padding-inline:12px 0; border-inline-start:1px solid var(--hairline); }
.quote-name { color:var(--sub); overflow-wrap:anywhere; }
strong { grid-column:1/-1; font-size:18px; font-weight:600; letter-spacing:-.02em; }
strong small { font-size:11px; font-weight:400; color:var(--sub); letter-spacing:normal; white-space:nowrap; }
.move { font-size:11px; font-weight:600; padding:2px 5px; border-radius:4px; }
.up { color:var(--green); }
.down { color:var(--red); }
.move.up,.move.down { background:color-mix(in srgb,currentColor 10%,transparent); }
.market-empty { color:var(--sub); font-size:13px; min-height:52px; }
.market-empty button { color:var(--action); }
@container (max-width: 430px) {
  .market-meta { flex:auto; min-width:min(100%,125px); gap:5px; }
  .market-switch { flex:1 0 auto; max-width:100%; }
  .market-switch button { flex:1 1 auto; min-width:0; padding-inline:4px; white-space:normal; overflow-wrap:anywhere; }
}
@container (max-width: 320px) {
  li { padding-inline-end:7px; font-size:11px; }
  li:nth-child(even) { padding-inline-start:7px; }
  .move { padding-inline:3px; }
  .market-switch button { font-size:11px; padding-inline:2px; }
  strong { font-size:16px; }
}
@media (max-height:700px) {
  .market-pulse { padding-block:8px 10px; margin-bottom:10px; }
  ul { row-gap:7px; }
}
</style>
